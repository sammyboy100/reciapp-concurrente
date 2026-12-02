"""Detalle de un recojo: datos extra del vecino, fotos, perfil público del
reciclador (estrellas, reseñas, vehículo), línea de tiempo y hora estimada.
"""
from __future__ import annotations

import base64
import json
import math
import re
import uuid
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.evidencia import Evidencia
from app.models.pc5 import Calificacion, SolicitudExtra
from app.models.solicitud import Solicitud
from app.models.user import Usuario
from app.services import ruteo

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "datos_simulados"
FOTOS = RAIZ / "uploads" / "solicitudes"
LIMA = timezone(timedelta(hours=-5))   # Perú no usa horario de verano

OPCIONES = {
    "ayuda_carga": "Necesito ayuda para cargar",
    "traer_bolsas": "Que traiga bolsas o sacos",
    "voluminoso": "Material pesado o voluminoso",
    "piso_alto": "Está en un piso alto",
    "llamar_al_llegar": "Llamar al llegar",
    "separado": "Ya está separado y limpio",
}
ETIQUETAS = ["Puntual", "Amable", "Cuidadoso", "Ayudó a cargar", "Buena comunicación", "Dejó todo limpio"]
FRANJAS = {"manana": (8, 12), "tarde": (12, 17), "noche": (17, 21)}
VELOCIDAD_KMH = 10.0          # triciclo de carga en calles del distrito
MAX_FOTOS = 6
MAX_BYTES_FOTO = 2_500_000


# ── Extras y fotos ────────────────────────────────────────────────────────────

def _guardar_foto(solicitud_id: int, data_url: str) -> str | None:
    m = re.match(r"^data:image/(png|jpe?g|webp);base64,(.+)$", data_url or "", re.S)
    if not m:
        return None
    try:
        crudo = base64.b64decode(m.group(2), validate=False)
    except (ValueError, TypeError):
        return None
    if not crudo or len(crudo) > MAX_BYTES_FOTO:
        return None
    ext = "jpg" if m.group(1).startswith("jp") else m.group(1)
    FOTOS.mkdir(parents=True, exist_ok=True)
    nombre = f"{solicitud_id}-{uuid.uuid4().hex[:10]}.{ext}"
    (FOTOS / nombre).write_bytes(crudo)
    return f"/uploads/solicitudes/{nombre}"


def _extra(db: Session, solicitud_id: int, crear: bool = False) -> SolicitudExtra | None:
    e = db.query(SolicitudExtra).filter(SolicitudExtra.solicitud_id == solicitud_id).first()
    if not e and crear:
        e = SolicitudExtra(solicitud_id=solicitud_id, opciones="", fotos="")
        db.add(e)
    return e


MATERIALES = {"papel", "carton", "plastico", "vidrio", "metal", "electronicos"}


def guardar_extras(db: Session, solicitud_id: int, observaciones: str | None, referencia: str | None,
                   opciones: list[str] | None, fotos: list[str] | None, materiales: list[str] | None = None,
                   principal: str | None = None) -> None:
    opciones = [o for o in (opciones or []) if o in OPCIONES]
    fotos = [f for f in (fotos or []) if f][:MAX_FOTOS]
    materiales = list(dict.fromkeys(m for m in (materiales or []) if m in MATERIALES and m != principal))
    if not (observaciones or referencia or opciones or fotos or materiales):
        return
    e = _extra(db, solicitud_id, crear=True)
    e.observaciones = (observaciones or "").strip()[:500] or None
    e.referencia = (referencia or "").strip()[:200] or None
    e.opciones = ",".join(dict.fromkeys(opciones))
    e.materiales = ",".join(materiales) or None
    urls = [u for u in (_guardar_foto(solicitud_id, f) for f in fotos) if u]
    e.fotos = "\n".join(urls)
    db.commit()


def agregar_fotos(db: Session, solicitud_id: int, fotos: list[str]) -> list[str]:
    e = _extra(db, solicitud_id, crear=True)
    actuales = [u for u in (e.fotos or "").split("\n") if u]
    libres = MAX_FOTOS - len(actuales)
    nuevas = [u for u in (_guardar_foto(solicitud_id, f) for f in fotos[:max(libres, 0)]) if u]
    e.fotos = "\n".join(actuales + nuevas)
    db.commit()
    return actuales + nuevas


def extras_de(db: Session, ids: list[int]) -> dict[int, dict]:
    if not ids:
        return {}
    out = {}
    for e in db.query(SolicitudExtra).filter(SolicitudExtra.solicitud_id.in_(ids)).all():
        out[e.solicitud_id] = {
            "observaciones": e.observaciones, "referencia": e.referencia,
            "opciones": [o for o in (e.opciones or "").split(",") if o],
            "fotos": [u for u in (e.fotos or "").split("\n") if u],
            "_otros": [m for m in (e.materiales or "").split(",") if m],
        }
    return out


def enriquecer(db: Session, sols: list[Solicitud]) -> list[dict]:
    """Agrega nombre del reciclador y extras a la salida de la lista."""
    from app.schemas.solicitud import SolicitudOut
    ids = [s.id for s in sols]
    extras = extras_de(db, ids)
    rec_ids = {s.reciclador_id for s in sols if s.reciclador_id} | {s.ciudadano_id for s in sols}
    nombres = {u.id: u.nombre for u in db.query(Usuario).filter(Usuario.id.in_(rec_ids)).all()} if rec_ids else {}
    calif = {c.solicitud_id: c.estrellas for c in db.query(Calificacion).filter(Calificacion.solicitud_id.in_(ids)).all()} if ids else {}
    out = []
    for s in sols:
        d = SolicitudOut.model_validate(s).model_dump()  # campos base; los extras se agregan abajo
        ex = dict(extras.get(s.id, {"observaciones": None, "referencia": None, "opciones": [], "fotos": [], "_otros": []}))
        d["materiales"] = [s.tipo_residuo] + [m for m in ex.pop("_otros", []) if m != s.tipo_residuo]
        d.update(ex)
        d["reciclador_nombre"] = nombres.get(s.reciclador_id)
        d["ciudadano_nombre"] = _corto(nombres.get(s.ciudadano_id, "Vecino"))
        d["mi_calificacion"] = calif.get(s.id)
        out.append(d)
    return out


# ── Perfil público del reciclador ─────────────────────────────────────────────

def _datos_perfil() -> dict:
    try:
        return json.loads((DATOS / "recicladores_perfil.json").read_text(encoding="utf-8"))["recicladores"]
    except (OSError, ValueError, KeyError):
        return {}


def _corto(nombre: str) -> str:
    partes = (nombre or "Vecino").split()
    return partes[0] + (f" {partes[1][0]}." if len(partes) > 1 else "")


def perfil_reciclador(db: Session, reciclador: Usuario, resenas: int = 6) -> dict:
    p = _datos_perfil().get(reciclador.correo, {})
    completadas = db.query(Solicitud).filter(Solicitud.reciclador_id == reciclador.id, Solicitud.estado == "completada")
    n_recojos = completadas.count()
    kg = db.query(func.coalesce(func.sum(Solicitud.cantidad_kg), 0.0)).filter(
        Solicitud.reciclador_id == reciclador.id, Solicitud.estado == "completada").scalar() or 0.0
    califs = db.query(Calificacion).filter(Calificacion.reciclador_id == reciclador.id).order_by(Calificacion.id.desc()).all()
    promedio = round(sum(c.estrellas for c in califs) / len(califs), 1) if califs else None
    distribucion = {str(i): sum(1 for c in califs if c.estrellas == i) for i in range(5, 0, -1)}
    etiquetas = Counter(t for c in califs for t in (c.etiquetas or "").split(",") if t)
    autores = {u.id: u.nombre for u in db.query(Usuario).filter(Usuario.id.in_({c.ciudadano_id for c in califs})).all()} if califs else {}
    anio = datetime.now(LIMA).year
    return {
        "id": reciclador.id,
        "nombre": reciclador.nombre,
        "nombre_corto": _corto(reciclador.nombre),
        "foto": f"/reciapp/npcs/{p.get('foto', 'npc-reciclador')}.webp",
        "celular": reciclador.celular,
        "zona": reciclador.zona_cobertura,
        "horario": reciclador.disponibilidad_horaria,
        "verificado": reciclador.estado_validacion == "aprobado",
        "vehiculo": p.get("vehiculo", "Triciclo de carga"),
        "color_vehiculo": p.get("color_vehiculo"),
        "anios": max(anio - int(p.get("desde", anio)), 0),
        "asociacion": p.get("asociacion"),
        "bio": p.get("bio"),
        "idiomas": p.get("idiomas", ["Español"]),
        "recojos": n_recojos,
        "kg_total": round(kg, 1),
        "estrellas": promedio,
        "total_resenas": len(califs),
        "distribucion": distribucion,
        "etiquetas": [{"texto": t, "veces": v} for t, v in etiquetas.most_common(4)],
        "resenas": [{"autor": _corto(autores.get(c.ciudadano_id, "Vecino")), "estrellas": c.estrellas,
                     "comentario": c.comentario, "etiquetas": [t for t in (c.etiquetas or "").split(",") if t],
                     "fecha": c.fecha.isoformat() if c.fecha else None} for c in califs[:resenas]],
    }


# ── Hora estimada y línea de tiempo ───────────────────────────────────────────

def _km(a: tuple[float, float], b: tuple[float, float]) -> float:
    r = 6371.0
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h)) * 1.3   # 1.3: las calles no van en línea recta


def _hhmm(d: datetime) -> str:
    return d.astimezone(LIMA).strftime("%H:%M")


def estimar_llegada(s: Solicitud, reciclador: Usuario | None) -> dict:
    ahora = datetime.now(timezone.utc)
    ini, fin = FRANJAS.get(s.franja_horaria, (8, 12))
    if s.estado == "en_camino":
        vivo = ruteo.obtener_ubicacion_activa(s.id)
        if vivo and vivo.get("eta_min") is not None:
            eta = max(int(round(vivo["eta_min"])), 1)
            return {"tipo": "en_vivo", "eta_min": eta, "hora": _hhmm(ahora + timedelta(minutes=eta)),
                    "origen": [vivo["lat"], vivo["lon"]]}
        origen = (reciclador.latitud, reciclador.longitud) if reciclador and reciclador.latitud else None
        destino = (s.latitud, s.longitud) if s.latitud else None
        total = (_km(origen, destino) / VELOCIDAD_KMH * 60) if origen and destino else 20.0
        total = max(total, 6.0)
        salida = s.fecha_asignacion or s.fecha_actualizacion or ahora
        if salida.tzinfo is None:
            salida = salida.replace(tzinfo=timezone.utc)
        transcurrido = (ahora - salida).total_seconds() / 60
        if transcurrido >= total:
            # Sin GPS y ya pasó el tiempo estimado (p. ej. datos de demostración): el
            # estimado vuelve a contar desde la última vuelta para no quedarse congelado.
            transcurrido %= total
            salida = ahora - timedelta(minutes=transcurrido)
        eta = max(int(round(total - transcurrido)), 2)
        return {"tipo": "estimado", "eta_min": eta, "hora": _hhmm(ahora + timedelta(minutes=eta)),
                "origen": list(origen) if origen else None, "salida": salida.isoformat(), "duracion_min": round(total, 1)}
    if s.estado in ("pendiente", "asignada"):
        # Ventana de una hora dentro de la franja elegida (estable para cada solicitud)
        h = ini + (s.id % max(fin - ini - 1, 1))
        return {"tipo": "ventana", "desde": f"{h:02d}:00", "hasta": f"{h + 1:02d}:00",
                "franja": f"{ini:02d}:00 – {fin:02d}:00", "fecha": s.fecha_recoleccion}
    return {"tipo": "ninguno"}


def linea_tiempo(db: Session, s: Solicitud) -> list[dict]:
    ev = db.query(Evidencia).filter(Evidencia.solicitud_id == s.id).order_by(Evidencia.id).first()
    cancelada = s.estado == "cancelada"
    orden = ["pendiente", "asignada", "en_camino", "pendiente_confirmacion", "completada"]
    pos = orden.index(s.estado) if s.estado in orden else 0
    if s.estado == "en_camino":
        pos = 2
    pasos = [
        ("creada", "Solicitud recibida", "Buscamos un reciclador de tu zona.", s.fecha_creacion, True),
        ("asignada", "Reciclador asignado", "Ya sabe dónde y cuándo recoger.", s.fecha_asignacion, pos >= 1 and bool(s.reciclador_id)),
        ("en_camino", "En camino", "Va hacia tu dirección.", s.fecha_asignacion if pos >= 2 else None, pos >= 2),
        ("recogido", "Material recogido", "Registró la foto y el peso.", ev.fecha_registro if ev else None, pos >= 3),
        ("completada", "Entrega confirmada", "Recibiste tus eco-créditos.", s.fecha_actualizacion if pos >= 4 else None, pos >= 4),
    ]
    out = []
    for clave, titulo, texto, fecha, hecho in pasos:
        out.append({"clave": clave, "titulo": titulo, "texto": texto, "hecho": bool(hecho),
                    "fecha": fecha.isoformat() if fecha and hecho else None})
    if cancelada:
        out = [p for p in out if p["hecho"]] + [{"clave": "cancelada", "titulo": "Cancelada", "texto": "Este recojo se canceló.",
                                                 "hecho": True, "fecha": s.fecha_actualizacion.isoformat() if s.fecha_actualizacion else None}]
    return out


def detalle(db: Session, s: Solicitud) -> dict:
    base = enriquecer(db, [s])[0]
    rec = db.get(Usuario, s.reciclador_id) if s.reciclador_id else None
    ev = db.query(Evidencia).filter(Evidencia.solicitud_id == s.id).order_by(Evidencia.id).first()
    cal = db.query(Calificacion).filter(Calificacion.solicitud_id == s.id).first()
    return {
        **base,
        "opciones_texto": [OPCIONES[o] for o in base["opciones"] if o in OPCIONES],
        "reciclador": perfil_reciclador(db, rec, resenas=3) if rec else None,
        "llegada": estimar_llegada(s, rec),
        "linea_tiempo": linea_tiempo(db, s),
        "evidencia": {"foto_url": ev.foto_url, "peso_kg": ev.peso_kg, "eco_creditos": ev.eco_creditos} if ev else None,
        "calificacion": {"estrellas": cal.estrellas, "comentario": cal.comentario,
                         "etiquetas": [t for t in (cal.etiquetas or "").split(",") if t]} if cal else None,
        "puede_cancelar": s.estado in ("pendiente", "asignada"),
        "puede_calificar": s.estado == "completada" and not cal and bool(s.reciclador_id),
        "etiquetas_disponibles": ETIQUETAS,
    }
