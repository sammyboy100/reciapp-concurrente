"""Historial de notificaciones (PC4 · HU-27).

Cada aviso importante que se envía por WebSocket también se guarda, para que
el usuario lo vea luego en su historial aunque no tuviera la app abierta.
"""
from __future__ import annotations

from app.core.eco_creditos import calcular  # noqa: F401  (se re-exporta para tests)
from app.db.session import SessionLocal
from app.models.pc4 import Notificacion

MAT = {"plastico": "plástico", "papel": "papel", "carton": "cartón", "vidrio": "vidrio",
       "metal": "metal", "organico": "orgánico", "electronicos": "electrónicos"}


def _texto(msg: dict) -> tuple[str, str, str] | None:
    """Traduce un evento de WebSocket a (título, cuerpo, enlace). None = no se guarda."""
    t = msg.get("tipo")
    if t == "solicitud_asignada":
        return "Tu solicitud tiene reciclador", "Un reciclador fue asignado a tu recojo. Te avisamos cuando salga.", f"/ciudadano/solicitudes/{msg.get('solicitud_id')}"
    if t == "solicitud_en_camino":
        return "Tu reciclador va en camino", "Puedes seguirlo en el mapa en tiempo real.", f"/ciudadano/solicitudes/{msg.get('solicitud_id')}"
    if t == "solicitud_reasignando":
        return "Buscamos otro reciclador", "El reciclador asignado no pudo ir. Ya estamos buscando a otro.", "/ciudadano/solicitudes"
    if t == "evidencia_registrada":
        return "Confirma tu recojo", "El reciclador registró la foto y el peso. Confírmalo para recibir tus eco-créditos.", f"/ciudadano/solicitudes/{msg.get('solicitud_id')}"
    if t == "eco_creditos_acreditados":
        c = msg.get("eco_creditos") or 0
        return f"Recibiste {c:g} eco-créditos", "Ya puedes canjearlos por recompensas.", "/ciudadano/canje"
    if t == "nueva_solicitud":
        kg = msg.get("cantidad_kg") or 0
        return "Tienes una solicitud asignada", f"{kg:g} kg de {MAT.get(msg.get('tipo_residuo'), 'material')} en {msg.get('direccion', 'tu zona')}.", "/reciclador"
    if t == "recoleccion_completada":
        return "Recojo confirmado", "El vecino confirmó la entrega. Se sumó a tus ganancias.", "/reciclador/ganancias"
    if t == "sala_meta_alcanzada":
        return "¡Tu sala llegó a la meta!", "Entra a ver el ranking y celebrar con tus vecinos.", f"/salas/{msg.get('sala_id')}" if msg.get("sala_id") else "/salas"
    return None


def registrar(usuario_id: int, titulo: str, cuerpo: str = "", enlace: str | None = None, tipo: str = "sistema", db=None) -> None:
    propia = db is None
    db = db or SessionLocal()
    try:
        db.add(Notificacion(usuario_id=usuario_id, tipo=tipo, titulo=titulo[:140], cuerpo=cuerpo[:400], enlace=enlace))
        db.commit()
    except Exception:
        db.rollback()
    finally:
        if propia:
            db.close()


def desde_evento(usuario_id: int, msg: dict) -> None:
    """Guarda el evento si es de los que el usuario querría ver después."""
    texto = _texto(msg)
    if texto and usuario_id:
        registrar(usuario_id, *texto, tipo=msg.get("tipo", "sistema"))
