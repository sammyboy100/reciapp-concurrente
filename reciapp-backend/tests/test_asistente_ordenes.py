"""El asistente Reci ejecuta órdenes reales desde el chat (PC4)."""
import pytest
from fastapi.testclient import TestClient

from app.llm import nlu


@pytest.mark.parametrize("frase,intencion", [
    ("¿qué pedidos tengo?", "ver_solicitudes"),
    ("¿hay pedidos nuevos?", "disponibles"),
    ("acepta ese pedido", "aceptar_pedido"),
    ("toma el segundo", "aceptar_pedido"),
    ("acepta el de cartón", "aceptar_pedido"),
    ("rechaza el pedido 12", "rechazar_pedido"),
    ("ya me recogieron el plástico", "confirmar_entrega"),
    ("cancela mi solicitud", "cancelar_solicitud"),
    ("¿cuánto he ganado esta semana?", "ganancias"),
    ("canjea el boleto del sorteo", "canje"),
    ("quiero reciclar 3 kilos de plástico mañana", "crear_solicitud"),
])
def test_intenciones_de_orden(frase, intencion):
    assert nlu.analizar(frase)["intencion"] == intencion


def test_referencias():
    r = nlu.extraer_referencia(nlu.normalizar("toma el pedido #14"))
    assert r["id"] == 14
    assert nlu.extraer_referencia("acepta el primero")["indice"] == 0
    assert nlu.extraer_referencia("acepta el 2")["indice"] == 1
    # «3 kilos» no es una referencia a un pedido
    assert nlu.extraer_referencia("toma el de 3 kilos")["indice"] is None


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


def _h(c, correo):
    r = c.post("/auth/login", data={"username": correo, "password": "Reciapp2026!"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _chat(c, h, mensaje, contexto=None):
    r = c.post("/api/asistente/chat", headers=h, json={"mensaje": mensaje, "contexto": contexto})
    assert r.status_code == 200, r.text
    return r.json()


def test_reciclador_lista_y_acepta(client):
    # Un vecino pide un recojo para que haya algo disponible
    hl = _h(client, "carlos@reciapp.pe")
    client.post("/api/solicitudes", headers=hl, json={"tipo_residuo": "carton", "cantidad_kg": 4, "fecha_recoleccion": "2030-01-10",
                                                      "franja_horaria": "tarde", "direccion": "Av. Puente Piedra 100",
                                                      "latitud": -11.86, "longitud": -77.07})
    h = _h(client, "pedro.reciclador@reciapp.pe")
    r = _chat(client, h, "¿hay pedidos nuevos?")
    assert r["accion"]["tipo"] == "lista_solicitudes" and r["accion"]["items"]
    elegido = next(i for i in r["accion"]["items"] if i["tipo_residuo"] == "carton")
    r2 = _chat(client, h, f"acepta el pedido #{elegido['id']}", r["contexto"])
    assert r2["accion"]["tipo"] == "solicitud_actualizada"
    assert r2["accion"]["solicitud"]["estado"] == "en_camino"
    # Ya no está disponible para otros
    otro = _chat(client, _h(client, "rosa.reciclador@reciapp.pe"), f"acepta el pedido #{elegido['id']}")
    assert otro["accion"]["tipo"] != "solicitud_actualizada"


def test_reciclador_ganancias(client):
    r = _chat(client, _h(client, "juan.reciclador@reciapp.pe"), "¿cuánto he ganado?")
    assert r["intencion"] == "ganancias" and "S/" in r["respuesta"]


def test_ciudadano_cancela_con_confirmacion(client):
    h = _h(client, "miguel@reciapp.pe")
    nueva = client.post("/api/solicitudes", headers=h, json={"tipo_residuo": "vidrio", "cantidad_kg": 2, "fecha_recoleccion": "2030-01-11",
                                                             "franja_horaria": "manana", "direccion": "Jr. Los Pinos 12",
                                                             "latitud": -11.86, "longitud": -77.07}).json()
    r = _chat(client, h, f"cancela mi solicitud #{nueva['id']}")
    assert r["accion"]["tipo"] == "pedir_confirmacion" and r["contexto"]["pendiente"]["id"] == nueva["id"]
    # Todavía no se canceló: espera el «sí»
    assert client.get(f"/api/solicitudes/{nueva['id']}", headers=h).json()["estado"] == "pendiente"
    r2 = _chat(client, h, "sí", r["contexto"])
    assert r2["accion"]["tipo"] == "solicitud_actualizada"
    assert client.get(f"/api/solicitudes/{nueva['id']}", headers=h).json()["estado"] == "cancelada"


def test_ciudadano_dice_no_y_no_pasa_nada(client):
    h = _h(client, "miguel@reciapp.pe")
    nueva = client.post("/api/solicitudes", headers=h, json={"tipo_residuo": "papel", "cantidad_kg": 2, "fecha_recoleccion": "2030-01-12",
                                                             "franja_horaria": "tarde", "direccion": "Jr. Los Pinos 12",
                                                             "latitud": -11.86, "longitud": -77.07}).json()
    r = _chat(client, h, f"cancela el pedido {nueva['id']}")
    r2 = _chat(client, h, "no", r["contexto"])
    assert "no hago nada" in r2["respuesta"].lower()
    assert client.get(f"/api/solicitudes/{nueva['id']}", headers=h).json()["estado"] == "pendiente"


def test_ciudadano_canjea_por_voz(client):
    h = _h(client, "lucia@reciapp.pe")
    antes = client.get("/api/recompensas", headers=h).json()["saldo"]
    r = _chat(client, h, "canjea el boleto del sorteo")
    assert r["accion"]["tipo"] == "pedir_confirmacion"
    r2 = _chat(client, h, "sí", r["contexto"])
    assert r2["accion"]["tipo"] == "canje_hecho" and r2["accion"]["canje"]["codigo"].startswith("RC-")
    assert client.get("/api/recompensas", headers=h).json()["saldo"] == pytest.approx(antes - 50)


def test_ciudadano_confirma_entrega(client):
    """Prepara un recojo «por confirmar» y el vecino lo cierra diciendo «ya me recogieron»."""
    from app.db.session import SessionLocal
    from app.models.evidencia import Evidencia
    from app.models.solicitud import Solicitud
    from app.models.user import Usuario
    h = _h(client, "jorge@reciapp.pe")
    nueva = client.post("/api/solicitudes", headers=h, json={"tipo_residuo": "metal", "cantidad_kg": 3, "fecha_recoleccion": "2030-01-13",
                                                             "franja_horaria": "manana", "direccion": "Calle Las Lomas 9",
                                                             "latitud": -11.86, "longitud": -77.07}).json()
    db = SessionLocal()
    juan = db.query(Usuario).filter(Usuario.correo == "juan.reciclador@reciapp.pe").first()
    s = db.get(Solicitud, nueva["id"])
    s.reciclador_id, s.estado = juan.id, "pendiente_confirmacion"
    db.add(Evidencia(solicitud_id=s.id, reciclador_id=juan.id, peso_kg=3, tipo_residuo="metal", eco_creditos=30, foto_url="/uploads/x.jpg"))
    db.commit()
    db.close()
    rec = client.get("/api/recompensas", headers=h).json()
    antes, bono = rec["saldo"], rec["nivel"]["bono"]   # el nivel del vecino suma un bono
    r = _chat(client, h, "ya me recogieron")
    assert r["accion"]["tipo"] == "solicitud_actualizada" and r["accion"].get("celebrar")
    assert client.get(f"/api/solicitudes/{nueva['id']}", headers=h).json()["estado"] == "completada"
    assert client.get("/api/recompensas", headers=h).json()["saldo"] == pytest.approx(antes + 30 * (1 + bono))


def test_no_ejecuta_ordenes_de_otro_rol(client):
    r = _chat(client, _h(client, "lucia@reciapp.pe"), "acepta el pedido #1")
    assert r["accion"]["tipo"] not in ("solicitud_actualizada",) or r["intencion"] == "confirmar"


def test_no_adivina_otro_material(client):
    """«cancela el de electrónicos» no debe cancelar el de vidrio aunque sea el único."""
    h = _h(client, "rosa@reciapp.pe")
    v = client.post("/api/solicitudes", headers=h, json={"tipo_residuo": "vidrio", "cantidad_kg": 2, "fecha_recoleccion": "2030-01-14",
                                                         "franja_horaria": "tarde", "direccion": "Jr. Los Pinos 3",
                                                         "latitud": -11.86, "longitud": -77.07}).json()
    r = _chat(client, h, "cancela el pedido de electrónicos")
    assert r["accion"]["tipo"] != "pedir_confirmacion"
    assert client.get(f"/api/solicitudes/{v['id']}", headers=h).json()["estado"] == "pendiente"


def test_boton_de_tarjeta_usa_el_pedido_exacto(client):
    """El botón de una tarjeta envía la orden con el pedido oculto (el id nunca se muestra)."""
    h = _h(client, "carlos@reciapp.pe")
    nueva = client.post("/api/solicitudes", headers=h, json={"tipo_residuo": "papel", "cantidad_kg": 6, "fecha_recoleccion": "2030-01-15",
                                                             "franja_horaria": "noche", "direccion": "Av. Puente Piedra 7",
                                                             "latitud": -11.86, "longitud": -77.07}).json()
    hr = _h(client, "rosa.reciclador@reciapp.pe")
    r = _chat(client, hr, "Tomar: 6 kg de papel", {"forzar": {"intencion": "aceptar_pedido", "id": nueva["id"]}})
    assert r["accion"]["tipo"] == "solicitud_actualizada" and r["accion"]["solicitud"]["id"] == nueva["id"]
    assert f"#{nueva['id']}" not in r["respuesta"]


def test_cancelar_no_se_confunde_con_pedir(client):
    """Caso real: «quiero cancelar el de 1.7 kg de plástico» (copiado de «1. 7 kg») creaba un pedido nuevo."""
    h = _h(client, "ana@reciapp.pe")
    base = {"franja_horaria": "tarde", "direccion": "Calle Las Lomas 1", "latitud": -11.86, "longitud": -77.07}
    a = client.post("/api/solicitudes", headers=h, json={**base, "tipo_residuo": "plastico", "cantidad_kg": 7, "fecha_recoleccion": "2030-02-01"}).json()
    b = client.post("/api/solicitudes", headers=h, json={**base, "tipo_residuo": "plastico", "cantidad_kg": 7, "fecha_recoleccion": "2030-02-02"}).json()
    lista = _chat(client, h, "mis solicitudes")
    orden = [i["id"] for i in lista["accion"]["items"]]
    assert a["id"] in orden and b["id"] in orden
    pos = orden.index(a["id"]) + 1
    r = _chat(client, h, f"quiero cancelar el de {pos}.7 kg de plastico", lista["contexto"])
    assert r["intencion"] != "crear_solicitud"
    assert r["accion"]["tipo"] == "pedir_confirmacion" and r["contexto"]["pendiente"]["id"] == a["id"]
    # Dos de plástico sin más pistas: pregunta cuál en vez de adivinar
    r2 = _chat(client, h, "cancela el de plástico", lista["contexto"])
    assert r2["accion"]["tipo"] == "lista_solicitudes"
    assert client.get(f"/api/solicitudes/{b['id']}", headers=h).json()["estado"] == "pendiente"


def test_responder_cual_sigue_la_misma_orden(client):
    """Caso real: «cancela ese pedido» → «¿Cuál cancelo?» → «El dos, 7 kg de plástico» preparaba un pedido nuevo."""
    h = _h(client, "rosa@reciapp.pe")
    base = {"franja_horaria": "tarde", "direccion": "Jr. Los Pinos 3", "latitud": -11.86, "longitud": -77.07, "tipo_residuo": "plastico", "cantidad_kg": 7}
    client.post("/api/solicitudes", headers=h, json={**base, "fecha_recoleccion": "2030-03-01"})
    client.post("/api/solicitudes", headers=h, json={**base, "fecha_recoleccion": "2030-03-02"})
    r = _chat(client, h, "Quiero cancelar ese pedido.")
    assert r["accion"]["tipo"] == "lista_solicitudes" and r["contexto"].get("esperando") == "cancelar_solicitud"
    segundo = r["accion"]["items"][1]["id"]
    r2 = _chat(client, h, "El dos 7 kg de plástico.", r["contexto"])
    assert r2["intencion"] == "cancelar_solicitud"
    assert r2["accion"]["tipo"] == "pedir_confirmacion" and r2["contexto"]["pendiente"]["id"] == segundo
    # Lo «esperando» dura un solo turno: un pedido nuevo después sigue siendo un pedido nuevo
    r3 = _chat(client, h, "quiero reciclar 3 kilos de papel mañana", {})
    assert r3["intencion"] == "crear_solicitud"


@pytest.mark.parametrize("frase,tipo", [
    ("Quiero reciclar una bomba atómica.", "peligro"),
    ("quiero reciclar unas jeringas", "peligroso_domestico"),
    ("quiero reciclar un sofá", "voluminoso"),
    ("quiero reciclar a mi suegra", "seres"),
    ("quiero reciclar unos zapatos mañana", "desconocido"),
])
def test_detecta_lo_que_no_se_recicla(frase, tipo):
    assert nlu.no_reciclable(nlu.normalizar(frase))["tipo"] == tipo


@pytest.mark.parametrize("frase", ["quiero reciclar plástico", "quiero reciclar 3 kilos de botellas", "quiero reciclar algo", "quiero reciclar"])
def test_no_estorba_pedidos_normales(frase):
    assert nlu.no_reciclable(nlu.normalizar(frase)) is None


def test_reci_no_arma_pedido_con_una_bomba(client):
    r = _chat(client, _h(client, "lucia@reciapp.pe"), "Quiero reciclar una bomba atómica.")
    assert r["intencion"] == "no_reciclable"
    assert "105" in r["respuesta"] and "¡Excelente!" not in r["respuesta"]
    assert not r.get("borrador")
