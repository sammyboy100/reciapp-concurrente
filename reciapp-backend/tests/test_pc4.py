"""PC4 · Canje, centros de acopio, ganancias, notificaciones, reporte municipal y recuperación."""
import pytest
from fastapi.testclient import TestClient

from app.api.v1.pc4 import zona_de
from app.core.precios import ganancia


def test_ganancia_material_mas_bono():
    g = ganancia("plastico", 3)
    assert g == {"material": 3.0, "bono": 2.0, "total": 5.0}


def test_zona_por_direccion():
    assert zona_de("Calle Las Lomas 456, Zapallal") == "Zapallal"
    assert zona_de("Mz. B Lt. 7, AA.HH. Laderas de Chillón") == "Laderas de Chillón"
    assert zona_de("Av. Juan Lecaros 245, Puente Piedra") == "Puente Piedra (Cercado)"


@pytest.fixture(scope="module")
def client():
    from app.db.session import engine
    from app.seed import seed
    engine.dispose()
    seed(reset=True)
    from app.main import app
    with TestClient(app) as c:
        yield c
    engine.dispose()  # suelta la base para los módulos de prueba que la recrean


def _login(c, correo, clave="Reciapp2026!"):
    r = c.post("/auth/login", data={"username": correo, "password": clave})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_canje_descuenta_y_entrega_codigo(client):
    h = _login(client, "lucia@reciapp.pe")
    antes = client.get("/api/recompensas", headers=h).json()
    assert antes["recompensas"] and antes["saldo"] >= 50
    r = client.post("/api/canjes", json={"recompensa_id": "sorteo-bici"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["codigo"].startswith("RC-")
    assert r.json()["saldo"] == pytest.approx(antes["saldo"] - 50)
    assert any(c["recompensa_id"] == "sorteo-bici" for c in client.get("/api/canjes", headers=h).json())
    # queda en el historial de notificaciones
    assert any("Canjeaste" in n["titulo"] for n in client.get("/api/notificaciones", headers=h).json()["items"])


def test_canje_sin_saldo_suficiente(client):
    h = _login(client, "lucia@reciapp.pe")
    r = client.post("/api/canjes", json={"recompensa_id": "kit-compost"}, headers=h)
    saldo = client.get("/api/recompensas", headers=h).json()["saldo"]
    if saldo < 600:
        assert r.status_code == 400 and "Te faltan" in r.json()["detail"]


def test_reciclador_no_canjea(client):
    h = _login(client, "juan.reciclador@reciapp.pe")
    assert client.post("/api/canjes", json={"recompensa_id": "sorteo-bici"}, headers=h).status_code == 403


def test_centros_filtrados_por_material(client):
    todos = client.get("/api/centros-acopio").json()
    raee = client.get("/api/centros-acopio?material=electronicos").json()
    assert len(todos) >= 5 and raee and all("electronicos" in c["materiales"] for c in raee)


def test_ganancias_del_reciclador(client):
    h = _login(client, "juan.reciclador@reciapp.pe")
    g = client.get("/api/reciclador/ganancias", headers=h).json()
    assert g["recojos_completados"] > 0 and g["totales"]["total"] > 0
    assert len(g["por_semana"]) == 8
    assert client.get("/api/reciclador/ganancias", headers=_login(client, "lucia@reciapp.pe")).status_code == 403


def test_notificaciones_marcar_leidas(client):
    h = _login(client, "lucia@reciapp.pe")
    n = client.get("/api/notificaciones", headers=h).json()
    assert n["items"]
    client.put("/api/notificaciones/leer-todas", headers=h)
    assert client.get("/api/notificaciones", headers=h).json()["no_leidas"] == 0


def test_resumen_y_reporte_admin(client):
    h = _login(client, "admin@reciapp.pe")
    r = client.get("/api/admin/resumen", headers=h).json()
    assert r["ciudadanos"] > 0 and r["kg_reciclado"] > 0
    rep = client.get("/api/admin/reporte", headers=h).json()
    assert rep["kg_total"] == pytest.approx(sum(z["kg"] for z in rep["por_zona"]), abs=0.5)
    csv = client.get("/api/admin/reporte.csv", headers=h)
    assert csv.status_code == 200 and "Zona;Material;Kg" in csv.text
    assert client.get("/api/admin/resumen", headers=_login(client, "lucia@reciapp.pe")).status_code == 403


def test_recuperar_y_restablecer(client, monkeypatch, capsys):
    from app.api.v1 import auth
    monkeypatch.setattr(auth, "DEMO_RECUPERACION", True)
    r = client.post("/auth/recuperar", json={"correo": "carlos@reciapp.pe"}).json()
    codigo = r["codigo_demo"]
    # correo inexistente: misma respuesta, sin código
    assert "codigo_demo" not in client.post("/auth/recuperar", json={"correo": "nadie@reciapp.pe"}).json()
    assert client.post("/auth/restablecer", json={"correo": "carlos@reciapp.pe", "codigo": "000000" if codigo != "000000" else "111111", "nueva": "NuevaClave2026"}).status_code == 400
    ok = client.post("/auth/restablecer", json={"correo": "carlos@reciapp.pe", "codigo": codigo, "nueva": "NuevaClave2026"})
    assert ok.status_code == 200
    _login(client, "carlos@reciapp.pe", "NuevaClave2026")
    # el código no se puede reutilizar
    assert client.post("/auth/restablecer", json={"correo": "carlos@reciapp.pe", "codigo": codigo, "nueva": "OtraClave2026"}).status_code == 400
