"""Detalle del recojo: extras y fotos, perfil del reciclador, calificación,
niveles con premios exclusivos y comprobante de canje por correo."""
import base64

import pytest
from fastapi.testclient import TestClient

from app.services import impacto

PNG = "data:image/png;base64," + base64.b64encode(
    bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                  "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")).decode()


@pytest.fixture(scope="module")
def client():
    from app.db.session import engine
    from app.seed import seed
    engine.dispose()
    seed(reset=True)
    from app.main import app
    with TestClient(app) as c:
        yield c
    engine.dispose()


def _login(c, correo):
    r = c.post("/auth/login", data={"username": correo, "password": "Reciapp2026!"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_niveles_crecen_con_bono():
    assert impacto.nivel_para(0)["nombre"] == "Semilla"
    assert impacto.nivel_para(60)["nombre"] == "Árbol" and impacto.nivel_para(60)["bono"] == 0.10
    assert impacto.nivel_para(5000)["siguiente"] is None
    tabla = impacto.tabla_niveles(60)
    assert len(tabla) == 7 and tabla[2]["estado"] == "actual" and tabla[3]["kg_faltan"] == 90


def test_solicitud_con_extras_y_fotos(client):
    h = _login(client, "carlos@reciapp.pe")
    r = client.post("/api/solicitudes", headers=h, json={
        "tipo_residuo": "carton", "cantidad_kg": 6, "fecha_recoleccion": "2030-02-01", "franja_horaria": "tarde",
        "direccion": "Av. Puente Piedra 100", "latitud": -11.86, "longitud": -77.07,
        "observaciones": "Cajas en la cochera", "referencia": "Puerta azul",
        "opciones": ["ayuda_carga", "traer_bolsas", "inventada"], "fotos": [PNG]})
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["opciones"] == ["ayuda_carga", "traer_bolsas"] and len(s["fotos"]) == 1
    assert client.get(s["fotos"][0]).status_code == 200
    d = client.get(f"/api/solicitudes/{s['id']}/detalle", headers=h).json()
    assert d["observaciones"] == "Cajas en la cochera" and "Necesito ayuda para cargar" in d["opciones_texto"]
    assert d["llegada"]["tipo"] == "ventana" and d["puede_cancelar"]
    assert d["linea_tiempo"][0]["hecho"] and not d["linea_tiempo"][1]["hecho"]
    mas = client.post(f"/api/solicitudes/{s['id']}/fotos", headers=h, json={"fotos": [PNG, PNG]}).json()
    assert len(mas["fotos"]) == 3
    # el reciclador ve los extras en las disponibles
    disp = client.get("/api/solicitudes/disponibles", headers=_login(client, "juan.reciclador@reciapp.pe")).json()
    assert any(x["id"] == s["id"] and "traer_bolsas" in x["opciones"] for x in disp)
    # otro vecino no puede verla
    assert client.get(f"/api/solicitudes/{s['id']}/detalle", headers=_login(client, "ana@reciapp.pe")).status_code == 403


def test_perfil_reciclador_con_resenas(client):
    h = _login(client, "lucia@reciapp.pe")
    sols = client.get("/api/solicitudes", headers=h).json()
    con_rec = next(x for x in sols if x["reciclador_id"])
    assert con_rec["reciclador_nombre"]
    p = client.get(f"/api/recicladores/{con_rec['reciclador_id']}/perfil", headers=h).json()
    assert p["foto"].startswith("/reciapp/npcs/") and p["vehiculo"]
    assert p["total_resenas"] >= 1 and 1 <= p["estrellas"] <= 5


def test_en_camino_tiene_hora_estimada(client):
    h = _login(client, "lucia@reciapp.pe")
    sols = client.get("/api/solicitudes", headers=h).json()
    en_camino = [x for x in sols if x["estado"] == "en_camino"]
    if not en_camino:
        pytest.skip("el seed no tiene recojos en camino para esta cuenta")
    d = client.get(f"/api/solicitudes/{en_camino[0]['id']}/detalle", headers=h).json()
    assert d["llegada"]["eta_min"] >= 1 and ":" in d["llegada"]["hora"]
    assert d["reciclador"]["nombre"]


def test_calificar_una_sola_vez(client):
    from app.db.session import SessionLocal
    from app.models.pc5 import Calificacion
    from app.models.solicitud import Solicitud
    h = _login(client, "lucia@reciapp.pe")
    db = SessionLocal()
    lucia_id = client.get("/api/solicitudes", headers=h).json()[0]["ciudadano_id"]
    s = db.query(Solicitud).filter(Solicitud.ciudadano_id == lucia_id, Solicitud.estado == "completada",
                                   Solicitud.reciclador_id.isnot(None)).first()
    db.query(Calificacion).filter(Calificacion.solicitud_id == s.id).delete()
    db.commit()
    sid = s.id
    db.close()
    r = client.post(f"/api/solicitudes/{sid}/calificar", headers=h, json={"estrellas": 5, "comentario": "Genial", "etiquetas": ["Puntual", "x"]})
    assert r.status_code == 201 and r.json()["etiquetas"] == ["Puntual"]
    assert client.post(f"/api/solicitudes/{sid}/calificar", headers=h, json={"estrellas": 4}).status_code == 409
    assert client.get(f"/api/solicitudes/{sid}/detalle", headers=h).json()["calificacion"]["estrellas"] == 5


def test_canje_envia_correo_y_respeta_nivel(client):
    h = _login(client, "lucia@reciapp.pe")
    cat = client.get("/api/recompensas", headers=h).json()
    assert any(r["exclusiva"] for r in cat["recompensas"])
    bloqueada = next((r for r in cat["recompensas"] if r["bloqueada"]), None)
    if bloqueada:
        assert client.post("/api/canjes", headers=h, json={"recompensa_id": bloqueada["id"]}).status_code == 403
    r = client.post("/api/canjes", headers=h, json={"recompensa_id": "sorteo-bici"})
    assert r.status_code == 201, r.text
    mail = r.json()["correo"]
    assert "***" in mail["para"] and mail["estado"] in ("simulado", "enviado")
    lista = client.get("/api/correos", headers=h).json()
    assert lista[0]["id"] == mail["id"]
    c = client.get(f"/api/correos/{mail['id']}", headers=h).json()
    assert r.json()["codigo"] in c["html"]
    assert client.get(f"/api/correos/{mail['id']}", headers=_login(client, "ana@reciapp.pe")).status_code == 404
    niv = client.get("/api/niveles", headers=h).json()
    assert len(niv["niveles"]) == 7 and any(n["premios"] for n in niv["niveles"])


def test_admin_ve_usuarios_y_suspende(client):
    h = _login(client, "admin@reciapp.pe")
    r = client.get("/api/admin/usuarios", headers=h).json()
    assert r["conteo"]["ciudadanos"] >= 6 and r["conteo"]["pendientes"] >= 1
    rec = client.get("/api/admin/usuarios?rol=reciclador", headers=h).json()["usuarios"]
    assert rec and all(u["rol"] == "reciclador" for u in rec)
    assert any(u["estrellas"] for u in rec)
    busca = client.get("/api/admin/usuarios?q=jorge", headers=h).json()["usuarios"]
    assert len(busca) == 1
    jorge = busca[0]
    ficha = client.get(f"/api/admin/usuarios/{jorge['id']}", headers=h).json()
    assert "ultimos_recojos" in ficha
    # suspender impide entrar; reactivar lo devuelve
    assert client.put(f"/api/admin/usuarios/{jorge['id']}/activo", headers=h, json={"activo": False}).status_code == 200
    assert client.post("/auth/login", data={"username": "jorge@reciapp.pe", "password": "Reciapp2026!"}).status_code in (400, 401, 403)
    client.put(f"/api/admin/usuarios/{jorge['id']}/activo", headers=h, json={"activo": True})
    assert client.post("/auth/login", data={"username": "jorge@reciapp.pe", "password": "Reciapp2026!"}).status_code == 200
    # un vecino no puede ver la lista
    assert client.get("/api/admin/usuarios", headers=_login(client, "lucia@reciapp.pe")).status_code == 403


def test_un_solo_recojo_con_varios_materiales(client):
    h = _login(client, "miguel@reciapp.pe")
    r = client.post("/api/solicitudes", headers=h, json={
        "tipo_residuo": "vidrio", "materiales": ["papel", "vidrio", "inventado"], "cantidad_kg": 6,
        "fecha_recoleccion": "2030-03-01", "franja_horaria": "tarde", "direccion": "Av. Puente Piedra 200"})
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["materiales"] == ["vidrio", "papel"]
    lista = client.get("/api/solicitudes", headers=h).json()
    assert sum(1 for x in lista if x["fecha_recoleccion"] == "2030-03-01") == 1
    assert client.get(f"/api/solicitudes/{s['id']}/detalle", headers=h).json()["materiales"] == ["vidrio", "papel"]
