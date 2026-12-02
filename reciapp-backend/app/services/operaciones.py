"""Operaciones sobre solicitudes que se pueden pedir con un botón o con la voz.

Las usan tanto los endpoints REST (app/api/v1/solicitudes.py) como el asistente
Reci cuando ejecuta una orden («acepta ese pedido», «ya me recogieron»…), para
que ambos caminos apliquen exactamente las mismas reglas y avisos.
"""
from __future__ import annotations

import threading

from sqlalchemy.orm import Session

from app.crud import crud_evidencia, crud_solicitud, crud_user
from app.models.solicitud import Solicitud
from app.models.user import Usuario
from app.services import salas as salas_svc
from app.services.asignacion import trigger_asignacion
from app.websockets.manager import manager

ACTIVAS_CIUDADANO = ("pendiente", "asignada", "en_camino", "pendiente_confirmacion")
ACTIVAS_RECICLADOR = ("asignada", "en_camino")
CANCELABLES = ("pendiente", "asignada")


class OperacionError(Exception):
    def __init__(self, status: int, detalle: str):
        super().__init__(detalle)
        self.status = status
        self.detalle = detalle


def _obtener(db: Session, solicitud_id: int) -> Solicitud:
    s = crud_solicitud.get_by_id(db, solicitud_id)
    if not s:
        raise OperacionError(404, "Solicitud no encontrada")
    return s


# ── Reciclador ───────────────────────────────────────────────────────────────

def tomar(db: Session, solicitud_id: int, reciclador: Usuario) -> Solicitud:
    """Toma una solicitud disponible (pendiente): queda en camino de inmediato."""
    s = crud_solicitud.tomar(db, solicitud_id, reciclador.id)
    if not s:
        raise OperacionError(409, "La solicitud ya no está disponible — alguien más la tomó primero")
    for r in crud_user.get_recicladores_activos(db):
        if r.id != reciclador.id:
            manager.notify_from_thread(r.id, {"tipo": "solicitud_no_disponible", "solicitud_id": s.id})
    manager.notify_from_thread(s.ciudadano_id, {"tipo": "solicitud_en_camino", "solicitud_id": s.id, "reciclador_id": s.reciclador_id})
    return s


def aceptar(db: Session, solicitud_id: int, reciclador: Usuario) -> Solicitud:
    """Acepta una solicitud que el sistema le asignó."""
    s = _obtener(db, solicitud_id)
    if s.reciclador_id != reciclador.id:
        raise OperacionError(403, "No eres el reciclador asignado a esta solicitud")
    if s.estado != "asignada":
        raise OperacionError(409, f"La solicitud está en estado '{s.estado}', no puede aceptarse")
    s = crud_solicitud.marcar_estado(db, s, "en_camino")
    manager.notify_from_thread(s.ciudadano_id, {"tipo": "solicitud_en_camino", "solicitud_id": s.id, "reciclador_id": s.reciclador_id})
    return s


def tomar_o_aceptar(db: Session, solicitud_id: int, reciclador: Usuario) -> Solicitud:
    """Lo que el reciclador quiere decir con «acepta ese pedido»."""
    s = _obtener(db, solicitud_id)
    if s.estado == "pendiente":
        return tomar(db, solicitud_id, reciclador)
    return aceptar(db, solicitud_id, reciclador)


def rechazar(db: Session, solicitud_id: int, reciclador: Usuario, en_segundo_plano=None) -> Solicitud:
    """Rechaza una asignación; se busca otro reciclador."""
    s = _obtener(db, solicitud_id)
    if s.reciclador_id != reciclador.id:
        raise OperacionError(403, "No eres el reciclador asignado a esta solicitud")
    if s.estado != "asignada":
        raise OperacionError(409, f"La solicitud está en estado '{s.estado}', no puede rechazarse")
    s = crud_solicitud.resetear_asignacion(db, s)
    manager.notify_from_thread(s.ciudadano_id, {"tipo": "solicitud_reasignando", "solicitud_id": s.id})
    args = (solicitud_id, 1, {reciclador.id})
    if en_segundo_plano:
        en_segundo_plano(trigger_asignacion, *args)
    else:
        threading.Thread(target=trigger_asignacion, args=args, daemon=True).start()
    return s


# ── Ciudadano ────────────────────────────────────────────────────────────────

def confirmar_entrega(db: Session, solicitud_id: int, ciudadano: Usuario) -> tuple[Solicitud, float]:
    """El vecino confirma que entregó: se acreditan eco-créditos y se suma a sus salas."""
    s = _obtener(db, solicitud_id)
    if s.ciudadano_id != ciudadano.id:
        raise OperacionError(403, "No eres el ciudadano de esta solicitud")
    if s.estado != "pendiente_confirmacion":
        raise OperacionError(409, f"La solicitud está en estado '{s.estado}', no puede confirmarse")
    evidencias = crud_evidencia.get_by_solicitud(db, solicitud_id)
    if not evidencias:
        raise OperacionError(400, "No hay evidencia registrada para confirmar")
    total = sum(e.eco_creditos for e in evidencias)
    # Bono del nivel del vecino (Brote +5 %, Árbol +10 %…) calculado con lo que ya tenía reciclado
    from app.crud import crud_perfil
    from app.services import impacto
    previos = sum(x["cantidad_kg"] for x in crud_perfil.solicitudes_completadas(db, ciudadano.id, "ciudadano"))
    bono = impacto.nivel_para(previos)["bono"]
    if bono:
        total = round(total * (1 + bono), 2)
    actualizado = crud_user.sumar_eco_creditos(db, ciudadano.id, total)
    s = crud_solicitud.marcar_estado(db, s, "completada")
    manager.notify_from_thread(s.ciudadano_id, {
        "tipo": "eco_creditos_acreditados", "solicitud_id": s.id, "eco_creditos": total,
        "wallet_total": actualizado.eco_creditos if actualizado else total,
    })
    salas_svc.registrar_aporte(db, s)
    manager.notify_from_thread(s.reciclador_id, {"tipo": "recoleccion_completada", "solicitud_id": s.id})
    return s, total


def cancelar(db: Session, solicitud_id: int, ciudadano: Usuario) -> Solicitud:
    """El vecino cancela un recojo que todavía no salió."""
    s = _obtener(db, solicitud_id)
    if s.ciudadano_id != ciudadano.id:
        raise OperacionError(403, "No eres el ciudadano de esta solicitud")
    if s.estado == "en_camino":
        raise OperacionError(409, "El reciclador ya va en camino; ya no se puede cancelar desde la app")
    if s.estado not in CANCELABLES:
        raise OperacionError(409, f"La solicitud está en estado '{s.estado}', no puede cancelarse")
    reciclador_id = s.reciclador_id
    s = crud_solicitud.marcar_estado(db, s, "cancelada")
    if reciclador_id:
        manager.notify_from_thread(reciclador_id, {"tipo": "solicitud_cancelada", "solicitud_id": s.id})
    for r in crud_user.get_recicladores_activos(db):
        if r.id != reciclador_id:
            manager.notify_from_thread(r.id, {"tipo": "solicitud_no_disponible", "solicitud_id": s.id})
    return s
