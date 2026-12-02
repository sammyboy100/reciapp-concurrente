"""PC4 · Lo que faltaba para cerrar el ciclo de cada actor del modelo de negocio.

- Ciudadano: canje de eco-créditos (HU-24) y centros de acopio (HU-25).
- Reciclador: historial de ganancias (HU-26).
- Todos: historial de notificaciones (HU-27).
- Admin / Municipalidad: indicadores reales y reporte de kg por material y zona (HU-28).
"""
from __future__ import annotations

import csv
import io
import json
import secrets
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user, require_role
from app.core.precios import BONO_POR_RECOJO_SOLES, PRECIO_SOLES_POR_KG, ganancia
from app.db.session import get_db
from app.models.evidencia import Evidencia
from app.models.pc4 import Canje, Notificacion
from app.models.solicitud import Solicitud
from app.models.user import Usuario
from app.crud import crud_perfil
from app.models.pc5 import Correo
from app.services import correo as correo_svc
from app.services import impacto
from app.services.notificaciones import registrar

router = APIRouter()
DATOS = Path(__file__).resolve().parents[3] / "datos_simulados"


def _json(nombre: str) -> dict:
    return json.loads((DATOS / nombre).read_text(encoding="utf-8"))


def _fecha(s: Solicitud) -> date:
    try:
        return date.fromisoformat(s.fecha_recoleccion)
    except (TypeError, ValueError):
        return (s.fecha_actualizacion or s.fecha_creacion or datetime.now(timezone.utc)).date()


# ── Canje de eco-créditos (HU-24) ─────────────────────────────────────────────

def catalogo() -> list[dict]:
    return _json("recompensas.json")["recompensas"]


class CanjeIn(BaseModel):
    recompensa_id: str


def _canje_out(c: Canje) -> dict:
    return {"id": c.id, "recompensa_id": c.recompensa_id, "recompensa": c.recompensa_nombre, "creditos": c.creditos,
            "codigo": c.codigo, "estado": c.estado, "fecha": c.fecha.isoformat() if c.fecha else None}


def _nivel_de(db: Session, user: Usuario) -> dict:
    return impacto.calcular(crud_perfil.solicitudes_completadas(db, user.id, user.rol))


def _con_bloqueo(r: dict, i_usuario: int) -> dict:
    i_req = impacto.nivel_indice(r.get("nivel_minimo"))
    return {**r, "nivel_indice": i_req, "bloqueada": i_req > i_usuario, "exclusiva": i_req > 0}


@router.get("/recompensas", tags=["Canje de eco-créditos"], summary="Catálogo de recompensas, saldo y nivel del usuario")
def listar_recompensas(user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    imp = _nivel_de(db, user)
    i = imp["nivel"]["indice"]
    return {"saldo": round(user.eco_creditos or 0, 2), "nivel": imp["nivel"], "kg_total": imp["kg_total"],
            "recompensas": [_con_bloqueo(r, i) for r in catalogo()]}


@router.get("/niveles", tags=["Canje de eco-créditos"], summary="Tabla de niveles con lo que falta para cada uno")
def niveles(user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    imp = _nivel_de(db, user)
    tabla = impacto.tabla_niveles(imp["kg_total"])
    for n in tabla:
        n["premios"] = [{"id": r["id"], "nombre": r["nombre"], "creditos": r["creditos"]}
                        for r in catalogo() if r.get("nivel_minimo") == n["nombre"] and n["indice"] > 0]
    return {"kg_total": imp["kg_total"], "nivel": imp["nivel"], "niveles": tabla}


@router.get("/canjes", tags=["Canje de eco-créditos"], summary="Mis canjes con su código")
def mis_canjes(user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Canje).filter(Canje.usuario_id == user.id).order_by(Canje.fecha.desc(), Canje.id.desc())
    return [_canje_out(c) for c in q.all()]


@router.post("/canjes", tags=["Canje de eco-créditos"], status_code=201, summary="Canjear eco-créditos; el código llega al correo")
def canjear(data: CanjeIn, user: Usuario = Depends(require_role("ciudadano")), db: Session = Depends(get_db)):
    r = next((x for x in catalogo() if x["id"] == data.recompensa_id), None)
    if not r:
        raise HTTPException(status_code=404, detail="Esa recompensa no existe")
    imp = _nivel_de(db, user)
    if _con_bloqueo(r, imp["nivel"]["indice"])["bloqueada"]:
        raise HTTPException(status_code=403, detail=f"Este premio es exclusivo del nivel {r['nivel_minimo']}. ¡Sigue reciclando!")
    saldo = user.eco_creditos or 0
    if saldo < r["creditos"]:
        raise HTTPException(status_code=400, detail=f"Te faltan {r['creditos'] - saldo:g} eco-créditos para esta recompensa")
    user.eco_creditos = round(saldo - r["creditos"], 2)
    codigo = "RC-" + "-".join(secrets.token_hex(2).upper() for _ in range(2))
    c = Canje(usuario_id=user.id, recompensa_id=r["id"], recompensa_nombre=r["nombre"], creditos=r["creditos"], codigo=codigo)
    db.add(c)
    db.commit()
    db.refresh(c)
    html, texto = correo_svc.plantilla_canje(user.nombre.split(" ")[0], r["nombre"], r.get("aliado", "ReciApp"), codigo,
                                             r["creditos"], user.eco_creditos, r.get("instrucciones", "Muestra este código al aliado."))
    mail = correo_svc.enviar(db, user, f"Tu canje en ReciApp: {r['nombre']}", html, texto)
    registrar(user.id, f"Canjeaste: {r['nombre']}", f"Te enviamos el código {codigo} a tu correo.", "/correos", tipo="canje", db=db)
    return {**_canje_out(c), "saldo": user.eco_creditos,
            "correo": {"id": mail.id, "para": correo_svc.enmascarar(user.correo), "asunto": mail.asunto, "estado": mail.estado}}


# ── Correos enviados (comprobantes) ───────────────────────────────────────────

def _correo_out(c: Correo, con_html: bool = False) -> dict:
    out = {"id": c.id, "para": c.para, "asunto": c.asunto, "estado": c.estado, "fecha": c.fecha.isoformat() if c.fecha else None}
    if con_html:
        out["html"] = c.html
    return out


@router.get("/correos", tags=["Canje de eco-créditos"], summary="Correos que ReciApp me envió")
def mis_correos(user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Correo).filter(Correo.usuario_id == user.id).order_by(Correo.id.desc()).limit(50)
    return [_correo_out(c) for c in q.all()]


@router.get("/correos/{correo_id}", tags=["Canje de eco-créditos"], summary="Ver un correo")
def ver_correo(correo_id: int, user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.query(Correo).filter(Correo.id == correo_id, Correo.usuario_id == user.id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Correo no encontrado")
    return _correo_out(c, con_html=True)


# ── Centros de acopio (HU-25) ─────────────────────────────────────────────────

@router.get("/centros-acopio", tags=["Centros de acopio"], summary="Puntos donde llevar el material uno mismo")
def centros_acopio(material: str | None = None):
    centros = _json("centros_acopio.json")["centros"]
    if material:
        centros = [c for c in centros if material in c["materiales"]]
    return centros


# ── Ganancias del reciclador (HU-26) ──────────────────────────────────────────

@router.get("/reciclador/ganancias", tags=["Ganancias del reciclador"], summary="Ganancias estimadas por recojo, semana y mes")
def ganancias(user: Usuario = Depends(require_role("reciclador")), db: Session = Depends(get_db)):
    sols = (db.query(Solicitud).filter(Solicitud.reciclador_id == user.id, Solicitud.estado == "completada").all())
    pesos = {e.solicitud_id: e.peso_kg for e in db.query(Evidencia).filter(Evidencia.reciclador_id == user.id).all()}
    hoy = date.today()
    lunes = hoy - timedelta(days=hoy.weekday())
    recojos, semanas, por_mat = [], defaultdict(float), defaultdict(lambda: {"kg": 0.0, "soles": 0.0})
    tot = {"hoy": 0.0, "semana": 0.0, "mes": 0.0, "total": 0.0}
    for s in sols:
        kg = pesos.get(s.id, s.cantidad_kg)
        g = ganancia(s.tipo_residuo, kg)
        f = _fecha(s)
        recojos.append({"solicitud_id": s.id, "fecha": f.isoformat(), "tipo_residuo": s.tipo_residuo, "kg": round(kg, 1),
                        "direccion": s.direccion, **g})
        tot["total"] += g["total"]
        if f == hoy: tot["hoy"] += g["total"]
        if f >= lunes: tot["semana"] += g["total"]
        if f.year == hoy.year and f.month == hoy.month: tot["mes"] += g["total"]
        semanas[(f - timedelta(days=f.weekday())).isoformat()] += g["total"]
        por_mat[s.tipo_residuo]["kg"] += kg
        por_mat[s.tipo_residuo]["soles"] += g["material"]
    serie = []
    for i in range(7, -1, -1):
        ini = lunes - timedelta(weeks=i)
        serie.append({"semana": ini.isoformat(), "soles": round(semanas.get(ini.isoformat(), 0.0), 2)})
    recojos.sort(key=lambda r: r["fecha"], reverse=True)
    return {
        "totales": {k: round(v, 2) for k, v in tot.items()},
        "recojos_completados": len(recojos),
        "kg_total": round(sum(r["kg"] for r in recojos), 1),
        "por_semana": serie,
        "por_material": [{"tipo_residuo": m, "kg": round(v["kg"], 1), "soles": round(v["soles"], 2)}
                          for m, v in sorted(por_mat.items(), key=lambda kv: -kv[1]["soles"])],
        "recojos": recojos[:50],
        "tarifas": {"precio_por_kg": PRECIO_SOLES_POR_KG, "bono_por_recojo": BONO_POR_RECOJO_SOLES},
    }


# ── Historial de notificaciones (HU-27) ───────────────────────────────────────

def _notif_out(n: Notificacion) -> dict:
    return {"id": n.id, "tipo": n.tipo, "titulo": n.titulo, "cuerpo": n.cuerpo, "enlace": n.enlace,
            "leida": n.leida, "fecha": n.fecha.isoformat() if n.fecha else None}


@router.get("/notificaciones", tags=["Notificaciones"], summary="Historial de avisos del usuario")
def listar_notificaciones(limite: int = Query(50, le=200), user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Notificacion).filter(Notificacion.usuario_id == user.id)
    items = q.order_by(Notificacion.fecha.desc(), Notificacion.id.desc()).limit(limite).all()
    return {"no_leidas": q.filter(Notificacion.leida.is_(False)).count(), "items": [_notif_out(n) for n in items]}


@router.put("/notificaciones/leer-todas", tags=["Notificaciones"])
def leer_todas(user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notificacion).filter(Notificacion.usuario_id == user.id, Notificacion.leida.is_(False)).update({"leida": True})
    db.commit()
    return {"ok": True}


@router.put("/notificaciones/{nid}/leida", tags=["Notificaciones"])
def marcar_leida(nid: int, user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.get(Notificacion, nid)
    if not n or n.usuario_id != user.id:
        raise HTTPException(status_code=404, detail="Notificación no encontrada")
    n.leida = True
    db.commit()
    return _notif_out(n)


# ── Admin: indicadores reales y reporte para la municipalidad (HU-28) ─────────

ZONAS = ["Zapallal", "Santa Rosa", "Shangrila", "La Ensenada", "Lomas de Zapallal", "Copacabana", "Laderas de Chillón"]


def zona_de(direccion: str) -> str:
    d = (direccion or "").lower()
    for z in sorted(ZONAS, key=len, reverse=True):
        if z.lower() in d:
            return z
    return "Puente Piedra (Cercado)"


def _completadas(db: Session, desde: date | None, hasta: date | None) -> list[tuple[Solicitud, float]]:
    pesos = {e.solicitud_id: e.peso_kg for e in db.query(Evidencia).all()}
    out = []
    for s in db.query(Solicitud).filter(Solicitud.estado == "completada").all():
        f = _fecha(s)
        if (desde and f < desde) or (hasta and f > hasta):
            continue
        out.append((s, pesos.get(s.id, s.cantidad_kg)))
    return out


@router.get("/admin/resumen", tags=["Administración"], dependencies=[Depends(require_role("admin"))],
            summary="Indicadores del panel calculados con los datos reales")
def resumen(db: Session = Depends(get_db)):
    hace7 = datetime.now(timezone.utc) - timedelta(days=7)
    hoy = date.today()
    ciudadanos = db.query(Usuario).filter(Usuario.rol == "ciudadano").all()
    recicladores = db.query(Usuario).filter(Usuario.rol == "reciclador", Usuario.activo.is_(True)).all()

    def nuevo(u):
        f = u.fecha_registro
        return f is not None and (f if f.tzinfo else f.replace(tzinfo=timezone.utc)) >= hace7

    todas = _completadas(db, None, None)
    mes = [(s, kg) for s, kg in todas if _fecha(s).year == hoy.year and _fecha(s).month == hoy.month]
    return {
        "ciudadanos": len(ciudadanos), "ciudadanos_nuevos_7d": sum(1 for u in ciudadanos if nuevo(u)),
        "recicladores_activos": len(recicladores), "recicladores_nuevos_7d": sum(1 for u in recicladores if nuevo(u)),
        "recolecciones": db.query(Solicitud).count(), "recolecciones_completadas": len(todas),
        "recolecciones_mes": len(mes),
        "kg_reciclado": round(sum(kg for _, kg in todas), 1), "kg_mes": round(sum(kg for _, kg in mes), 1),
        "eco_creditos_canjeados": round(sum(c.creditos for c in db.query(Canje).all()), 1),
    }


def _reporte(db: Session, desde: date | None, hasta: date | None) -> dict:
    filas = _completadas(db, desde, hasta)
    por_mat, por_zona, cruz = defaultdict(float), defaultdict(float), defaultdict(float)
    for s, kg in filas:
        z = zona_de(s.direccion)
        por_mat[s.tipo_residuo] += kg
        por_zona[z] += kg
        cruz[(z, s.tipo_residuo)] += kg
    co2 = impacto.calcular([{"tipo_residuo": s.tipo_residuo, "cantidad_kg": kg} for s, kg in filas])["co2_evitado_kg"]
    return {
        "desde": desde.isoformat() if desde else None, "hasta": hasta.isoformat() if hasta else None,
        "recolecciones": len(filas), "kg_total": round(sum(kg for _, kg in filas), 1), "co2_evitado_kg": co2,
        "hogares": len({s.ciudadano_id for s, _ in filas}),
        "por_material": [{"tipo_residuo": m, "kg": round(v, 1)} for m, v in sorted(por_mat.items(), key=lambda kv: -kv[1])],
        "por_zona": [{"zona": z, "kg": round(v, 1)} for z, v in sorted(por_zona.items(), key=lambda kv: -kv[1])],
        "detalle": [{"zona": z, "tipo_residuo": m, "kg": round(v, 1)} for (z, m), v in sorted(cruz.items())],
    }


@router.get("/admin/reporte", tags=["Administración"], dependencies=[Depends(require_role("admin"))],
            summary="Kg recolectados por material y zona (para la municipalidad)")
def reporte(desde: date | None = None, hasta: date | None = None, db: Session = Depends(get_db)):
    return _reporte(db, desde, hasta)


@router.get("/admin/reporte.csv", tags=["Administración"], dependencies=[Depends(require_role("admin"))],
            summary="El mismo reporte en CSV (abre en Excel)")
def reporte_csv(desde: date | None = None, hasta: date | None = None, db: Session = Depends(get_db)):
    r = _reporte(db, desde, hasta)
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")
    w.writerow(["Reporte ReciApp · Puente Piedra"])
    w.writerow(["Periodo", r["desde"] or "inicio", r["hasta"] or "hoy"])
    w.writerow(["Recolecciones", r["recolecciones"]])
    w.writerow(["Hogares participantes", r["hogares"]])
    w.writerow(["Kg reciclados", str(r["kg_total"]).replace(".", ",")])
    w.writerow(["CO2 evitado estimado (kg)", str(r["co2_evitado_kg"]).replace(".", ",")])
    w.writerow([])
    w.writerow(["Zona", "Material", "Kg"])
    for d in r["detalle"]:
        w.writerow([d["zona"], d["tipo_residuo"], str(d["kg"]).replace(".", ",")])
    nombre = f"reporte-reciapp-{date.today().isoformat()}.csv"
    return StreamingResponse(iter(["﻿" + buf.getvalue()]), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f'attachment; filename="{nombre}"'})
