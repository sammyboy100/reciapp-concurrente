"""Órdenes que Reci ejecuta de verdad desde el chat (voz o texto).

Reciclador: «¿qué pedidos tengo?», «¿hay pedidos nuevos?», «acepta ese pedido»,
            «toma el segundo», «rechaza el #14», «¿cuánto he ganado?».
Ciudadano:  «mis solicitudes», «ya me recogieron», «cancela mi solicitud»,
            «¿cuántos créditos tengo?», «canjea el boleto del sorteo».

Reglas de seguridad:
- Cada orden usa app.services.operaciones, con las mismas validaciones que los
  botones de la app (rol, dueño de la solicitud, estado).
- Lo que no se puede deshacer fácilmente (cancelar, gastar eco-créditos) se
  confirma primero: Reci pregunta y espera un «sí».
- La conversación guarda un pequeño `contexto` (la última lista mostrada y el
  pedido en foco) para entender «ese», «el primero» o «el de plástico».
"""
from __future__ import annotations

import re
from datetime import date

from sqlalchemy.orm import Session

from app.crud import crud_solicitud
from app.llm import nlu
from app.models.solicitud import Solicitud
from app.models.user import Usuario
from app.services import operaciones as ops

FRANJA = {"manana": "en la mañana", "tarde": "en la tarde", "noche": "en la noche"}
ESTADO = {"pendiente": "disponible", "asignada": "por aceptar", "en_camino": "en camino",
          "pendiente_confirmacion": "por confirmar", "completada": "completada", "cancelada": "cancelada"}
# Lo mismo contado desde el lado del vecino
ESTADO_CIUDADANO = {**ESTADO, "pendiente": "buscando reciclador", "asignada": "reciclador asignado"}

PALABRAS_RECOMPENSA = {
    "sorteo-bici": ["sorteo", "bicicleta", "bici", "boleto"],
    "bolsa-reutilizable": ["bolsa reutilizable", "bolsa de tela", "bolsa"],
    "descuento-bodega": ["descuento", "bodega", "cupon"],
    "menu-vecinal": ["menu", "comedor", "almuerzo"],
    "arbol-parque": ["arbol", "plantar"],
    "kit-compost": ["compost", "compostaje", "compostera", "kit"],
}


# ── Utilidades ────────────────────────────────────────────────────────────────

def _cuando(s: Solicitud) -> str:
    try:
        d = (date.fromisoformat(s.fecha_recoleccion) - date.today()).days
        dia = {0: "hoy", 1: "mañana", -1: "ayer"}.get(d) or date.fromisoformat(s.fecha_recoleccion).strftime("el %d/%m")
    except (TypeError, ValueError):
        dia = ""
    return f"{dia} {FRANJA.get(s.franja_horaria, '')}".strip()


def item(s: Solicitud, rol: str = "reciclador") -> dict:
    """Forma que la tarjeta del chat sabe dibujar."""
    textos = ESTADO_CIUDADANO if rol == "ciudadano" else ESTADO
    return {"id": s.id, "tipo_residuo": s.tipo_residuo, "cantidad_kg": s.cantidad_kg, "direccion": s.direccion,
            "cuando": _cuando(s), "estado": s.estado, "estado_texto": textos.get(s.estado, s.estado)}


def corto(s: Solicitud) -> str:
    """Cómo se nombra un pedido al usuario: por lo que es, nunca por su id interno."""
    mat = nlu.ETIQUETA_MATERIAL.get(s.tipo_residuo, s.tipo_residuo)
    return f"{s.cantidad_kg:g} kg de {mat} {_cuando(s)}".strip()


def _lista_texto(sols: list[Solicitud], maximo: int = 3) -> str:
    ord_ = ["el primero", "el segundo", "el tercero"]
    partes = [f"{ord_[k]}, {corto(s)}" if len(sols) > 1 else corto(s) for k, s in enumerate(sols[:maximo])]
    txt = partes[0] if len(partes) == 1 else ", ".join(partes[:-1]) + " y " + partes[-1]
    return txt + (f", y {len(sols) - maximo} más" if len(sols) > maximo else "")


def resolver(texto_norm: str, candidatos: list[Solicitud], contexto: dict) -> tuple[Solicitud | None, str | None]:
    """Elige el pedido al que se refiere la orden. Devuelve (pedido, motivo_si_no)."""
    if not candidatos:
        return None, "ninguno"
    ref = nlu.extraer_referencia(texto_norm)
    por_id = {s.id: s for s in candidatos}
    forzar = contexto.get("forzar") if isinstance(contexto.get("forzar"), dict) else None
    if forzar and forzar.get("id") is not None:   # viene de un botón: sin adivinar nada
        return por_id.get(forzar["id"]), (None if forzar["id"] in por_id else "no_esta")
    if ref["id"] is not None:
        return por_id.get(ref["id"]), (None if ref["id"] in por_id else "no_esta")
    # Orden de la última lista que vio el usuario (si sigue vigente)
    orden = [por_id[i] for i in (contexto.get("lista") or []) if i in por_id] or candidatos
    if ref.get("copia"):
        i, kg = ref["copia"]
        if i < len(orden) and abs(orden[i].cantidad_kg - kg) < 0.01:
            return orden[i], None
    if ref["indice"] is not None:
        return (orden[ref["indice"]], None) if ref["indice"] < len(orden) else (None, "no_esta")
    if ref["ultimo"]:
        return orden[-1], None
    kg = ref.get("kg")
    if ref["materiales"]:
        con = [s for s in orden if s.tipo_residuo in ref["materiales"]]
        if kg is not None and len(con) > 1:   # «el de 7 kg de plástico» desempata
            exactos = [s for s in con if abs(s.cantidad_kg - kg) < 0.01]
            if len(exactos) == 1:
                return exactos[0], None
        if len(con) == 1:
            return con[0], None
        if len(con) > 1:
            return None, "ambiguo"
        return None, "no_esta"   # nombró un material que no está entre sus pedidos: nunca adivinar otro
    if kg is not None and not ref["materiales"]:
        exactos = [s for s in orden if abs(s.cantidad_kg - kg) < 0.01]
        if len(exactos) == 1:
            return exactos[0], None
    foco = contexto.get("foco")
    if foco in por_id:
        return por_id[foco], None
    if len(candidatos) == 1:
        return candidatos[0], None
    return None, "ambiguo"


def _resp(texto: str, accion: dict | None = None, contexto: dict | None = None) -> dict:
    return {"texto": texto, "accion": accion or {"tipo": "ninguna"}, "contexto": contexto or {}}


def _mostrar(sols: list[Solicitud], rol: str, extra: dict | None = None) -> dict:
    return {"tipo": "lista_solicitudes", "rol": rol, "items": [item(s, rol) for s in sols[:6]], **(extra or {})}


def _hecho(s: Solicitud, rol: str = "reciclador", **extra) -> dict:
    """Acción para el frontend: refrescar listas y mostrar el pedido actualizado."""
    return {"tipo": "solicitud_actualizada", "solicitud": item(s, rol), **extra}


# ── Reciclador ────────────────────────────────────────────────────────────────

def _mis_pedidos(db: Session, u: Usuario) -> list[Solicitud]:
    orden = {"asignada": 0, "en_camino": 1}
    sols = [s for s in crud_solicitud.get_by_reciclador(db, u.id) if s.estado in ops.ACTIVAS_RECICLADOR]
    return sorted(sols, key=lambda s: (orden[s.estado], s.id))


def reciclador(db: Session, u: Usuario, intencion: str, t: str, ctx: dict) -> dict | None:
    if intencion == "ver_solicitudes":
        mios, libres = _mis_pedidos(db, u), crud_solicitud.get_pendientes(db)
        if not mios:
            if not libres:
                return _resp("No tienes pedidos asignados y por ahora no hay pedidos disponibles. Te aviso apenas llegue uno.")
            return _resp(f"No tienes pedidos asignados, pero hay {len(libres)} disponible{'s' if len(libres) != 1 else ''}: "
                         f"{_lista_texto(libres)}. Dime «acepta el primero» o el material.",
                         _mostrar(libres, "reciclador"), {"lista": [s.id for s in libres[:6]]})
        por_aceptar = [s for s in mios if s.estado == "asignada"]
        txt = f"Tienes {len(mios)} pedido{'s' if len(mios) != 1 else ''}: {_lista_texto(mios)}."
        if por_aceptar:
            txt += " ¿Acepto " + ("ese" if len(por_aceptar) == 1 else "el primero") + "?"
        if libres:
            txt += f" Además hay {len(libres)} disponible{'s' if len(libres) != 1 else ''} para tomar."
        return _resp(txt, _mostrar(mios, "reciclador"),
                     {"lista": [s.id for s in mios[:6]], "foco": por_aceptar[0].id if por_aceptar else None})

    if intencion == "disponibles":
        libres = crud_solicitud.get_pendientes(db)
        if not libres:
            return _resp("Ahora no hay pedidos disponibles. Te aviso apenas un vecino pida un recojo.")
        return _resp(f"Hay {len(libres)} pedido{'s' if len(libres) != 1 else ''} disponible{'s' if len(libres) != 1 else ''}: "
                     f"{_lista_texto(libres)}. Dime «acepta el primero» o «el de cartón».",
                     _mostrar(libres, "reciclador"), {"lista": [s.id for s in libres[:6]], "foco": libres[0].id if len(libres) == 1 else None})

    if intencion == "aceptar_pedido":
        candidatos = [s for s in _mis_pedidos(db, u) if s.estado == "asignada"] + crud_solicitud.get_pendientes(db)
        s, motivo = resolver(t, candidatos, ctx)
        if not s:
            if motivo == "ninguno":
                return _resp("No hay pedidos por aceptar ahora mismo. Te aviso apenas llegue uno.")
            if motivo == "no_esta":
                return _resp("Ese pedido ya no está disponible; quizás otro reciclador lo tomó. Te muestro los que quedan.",
                             _mostrar(candidatos, "reciclador"), {"lista": [c.id for c in candidatos[:6]]})
            return _resp("¿Cuál acepto? Dime «el primero», «el segundo» o el material, o tócalo en la lista.",
                         _mostrar(candidatos, "reciclador"), {"lista": [c.id for c in candidatos[:6]], "esperando": "aceptar_pedido"})
        try:
            s = ops.tomar_o_aceptar(db, s.id, u)
        except ops.OperacionError as e:
            return _resp(f"No pude aceptarlo: {e.detalle}.")
        return _resp(f"Listo, aceptaste el recojo de {corto(s)} en {s.direccion}. El vecino ya sabe que vas en camino.",
                     _hecho(s, ruta="/reciclador"), {"foco": s.id})

    if intencion == "rechazar_pedido":
        candidatos = [s for s in _mis_pedidos(db, u) if s.estado == "asignada"]
        s, motivo = resolver(t, candidatos, ctx)
        if not s:
            if motivo in ("ninguno", "no_esta"):
                return _resp("No tienes pedidos asignados por responder. Si ya vas en camino y no puedes ir, avísale al vecino desde el panel.")
            return _resp("¿Cuál rechazo? Dime «el primero», el material o tócalo en la lista.", _mostrar(candidatos, "reciclador"),
                         {"lista": [c.id for c in candidatos[:6]], "esperando": "rechazar_pedido"})
        try:
            s = ops.rechazar(db, s.id, u)
        except ops.OperacionError as e:
            return _resp(f"No pude rechazarlo: {e.detalle}.")
        return _resp(f"Hecho, rechacé el recojo de {corto(s)}. Busco a otro reciclador para ese vecino.", _hecho(s))

    if intencion == "ganancias":
        from app.api.v1.pc4 import ganancias  # import local: evita ciclo de importación
        g = ganancias(u, db)
        tot = g["totales"]
        if not g["recojos_completados"]:
            return _resp("Aún no tienes recojos confirmados. Cuando el vecino confirme la entrega, lo sumo a tus ganancias.")
        return _resp(f"Este mes llevas S/ {tot['mes']:.2f} y esta semana S/ {tot['semana']:.2f}, "
                     f"por {g['recojos_completados']} recojos ({g['kg_total']:g} kg en total).",
                     {"tipo": "ganancias", "totales": tot, "ruta": "/reciclador/ganancias"})

    if intencion == "confirmar_entrega":
        return _resp("Para cerrar un recojo necesito la foto y el peso. Te abro el panel para registrar la evidencia.",
                     {"tipo": "navegar", "ruta": "/reciclador"})
    if intencion in ("cancelar_solicitud", "canje"):
        return _resp("Eso es para los vecinos. Tú puedes aceptar o rechazar pedidos y ver tus ganancias.")
    return None


# ── Ciudadano ─────────────────────────────────────────────────────────────────

def _activas(db: Session, u: Usuario) -> list[Solicitud]:
    return [s for s in crud_solicitud.get_by_ciudadano(db, u.id) if s.estado in ops.ACTIVAS_CIUDADANO]


def _recompensa_mencionada(t: str) -> str | None:
    for rid, palabras in PALABRAS_RECOMPENSA.items():
        if any(re.search(r"\b" + re.escape(p) + r"\b", t) for p in palabras):
            return rid
    return None


def ciudadano(db: Session, u: Usuario, intencion: str, t: str, ctx: dict) -> dict | None:
    if intencion == "ver_solicitudes":
        act = _activas(db, u)
        if not act:
            return _resp("No tienes recojos en curso. ¿Programamos uno? Dime, por ejemplo, «3 kilos de plástico mañana».")
        por_conf = [s for s in act if s.estado == "pendiente_confirmacion"]
        txt = f"Tienes {len(act)} recojo{'s' if len(act) != 1 else ''} en curso: " + "; ".join(
            f"{corto(s)} ({ESTADO_CIUDADANO[s.estado]})" for s in act[:3]) + "."
        if por_conf:
            txt += " Si ya entregaste, dime «ya me recogieron» y te acredito los eco-créditos."
        return _resp(txt, _mostrar(act, "ciudadano"), {"lista": [s.id for s in act[:6]], "foco": por_conf[0].id if por_conf else None})

    if intencion == "confirmar_entrega":
        candidatos = [s for s in _activas(db, u) if s.estado == "pendiente_confirmacion"]
        s, motivo = resolver(t, candidatos, ctx)
        if not s:
            if motivo in ("ninguno", "no_esta"):
                return _resp("No tienes recojos por confirmar. Aparecen cuando el reciclador registra la foto y el peso.")
            return _resp("¿Cuál confirmo? Tócalo en la lista o dime el material.", _mostrar(candidatos, "ciudadano"),
                         {"lista": [c.id for c in candidatos[:6]], "esperando": "confirmar_entrega"})
        try:
            s, creditos = ops.confirmar_entrega(db, s.id, u)
        except ops.OperacionError as e:
            return _resp(f"No pude confirmarlo: {e.detalle}.")
        db.refresh(u)
        return _resp(f"¡Confirmado! Recibiste {creditos:g} eco-créditos por tus {corto(s)}. Ahora tienes {u.eco_creditos:g}.",
                     _hecho(s, "ciudadano", celebrar=True, refrescar_usuario=True))

    if intencion == "cancelar_solicitud":
        act = _activas(db, u)
        candidatos = [s for s in act if s.estado in ops.CANCELABLES]
        s, motivo = resolver(t, candidatos, ctx)
        if not s:
            if motivo == "no_esta" and nlu.extraer_referencia(t)["materiales"]:
                mats = ", ".join(nlu.ETIQUETA_MATERIAL[m] for m in nlu.extraer_referencia(t)["materiales"])
                return _resp(f"No tienes un recojo de {mats} que se pueda cancelar. Estos son los que puedo cancelar:",
                             _mostrar(candidatos, "ciudadano"), {"lista": [c.id for c in candidatos[:6]]}) if candidatos else \
                    _resp(f"No tienes un recojo de {mats} que se pueda cancelar.")
            if any(x.estado == "en_camino" for x in act) and motivo in ("ninguno", "no_esta"):
                return _resp("Tu reciclador ya va en camino, así que ya no puedo cancelarlo desde aquí.")
            if motivo in ("ninguno", "no_esta"):
                return _resp("No tienes recojos que se puedan cancelar.")
            return _resp("¿Cuál cancelo? Tócalo en la lista o dime el material.", _mostrar(candidatos, "ciudadano"),
                         {"lista": [c.id for c in candidatos[:6]], "esperando": "cancelar_solicitud"})
        return _resp(f"¿Seguro que cancelo el recojo de {corto(s)}? Dime «sí» para cancelarlo o «no» para dejarlo.",
                     {"tipo": "pedir_confirmacion", "solicitud": item(s, "ciudadano")},
                     {"pendiente": {"tipo": "cancelar", "id": s.id}, "foco": s.id})

    if intencion == "canje":
        from app.api.v1.pc4 import catalogo
        saldo = u.eco_creditos or 0
        cat = catalogo()
        rid = _recompensa_mencionada(t)
        if not rid:
            alcanza = [r for r in cat if r["creditos"] <= saldo]
            txt = f"Tienes {saldo:g} eco-créditos."
            txt += (" Te alcanza para: " + ", ".join(r["nombre"].lower() for r in alcanza[:3]) + ". Dime cuál canjeo."
                    if alcanza else f" La recompensa más barata cuesta {min(r['creditos'] for r in cat):g}; ¡sigue reciclando!")
            return _resp(txt, {"tipo": "ninguna", "ruta": "/ciudadano/canje"})
        r = next(x for x in cat if x["id"] == rid)
        if saldo < r["creditos"]:
            return _resp(f"Para {r['nombre'].lower()} necesitas {r['creditos']:g} eco-créditos y tienes {saldo:g}. Te faltan {r['creditos'] - saldo:g}.")
        return _resp(f"¿Canjeo {r['nombre'].lower()} por {r['creditos']:g} eco-créditos? Te quedarían {saldo - r['creditos']:g}. Dime «sí» para confirmar.",
                     {"tipo": "pedir_confirmacion", "recompensa": {"id": r["id"], "nombre": r["nombre"], "creditos": r["creditos"]}},
                     {"pendiente": {"tipo": "canje", "recompensa_id": r["id"]}})

    if intencion == "ganancias":
        return None  # el ciudadano no tiene ganancias: se responde como impacto
    if intencion in ("aceptar_pedido", "rechazar_pedido"):
        return None  # se reinterpreta como confirmar / cancelar en asistente.py
    return None


def ejecutar_pendiente(db: Session, u: Usuario, pendiente: dict) -> dict:
    """El usuario dijo «sí» a una orden que pedía confirmación."""
    if pendiente.get("tipo") == "cancelar":
        try:
            s = ops.cancelar(db, int(pendiente["id"]), u)
        except (ops.OperacionError, KeyError, ValueError) as e:
            return _resp(f"No pude cancelarlo: {getattr(e, 'detalle', 'ya no está disponible')}.")
        return _resp(f"Listo, cancelé el recojo de {corto(s)}. Si fue un error, pídelo de nuevo cuando quieras.", _hecho(s, "ciudadano"))
    if pendiente.get("tipo") == "canje":
        from fastapi import HTTPException

        from app.api.v1.pc4 import CanjeIn, canjear
        try:
            c = canjear(CanjeIn(recompensa_id=pendiente.get("recompensa_id", "")), u, db)
        except HTTPException as e:
            return _resp(f"No pude canjearlo: {e.detail}.")
        return _resp(f"¡Canjeado! Tu código es {c['codigo']}. Muéstralo al aliado o a tu reciclador. Te quedan {c['saldo']:g} eco-créditos.",
                     {"tipo": "canje_hecho", "canje": c, "celebrar": True, "refrescar_usuario": True})
    return _resp("No había nada pendiente por confirmar.")


def ejecutar(db: Session, u: Usuario, intencion: str, texto_norm: str, contexto: dict | None) -> dict | None:
    ctx = contexto or {}
    if u.rol == "reciclador":
        return reciclador(db, u, intencion, texto_norm, ctx)
    if u.rol == "ciudadano":
        return ciudadano(db, u, intencion, texto_norm, ctx)
    return None
