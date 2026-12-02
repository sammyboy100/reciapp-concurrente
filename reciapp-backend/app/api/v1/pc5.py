"""Detalle del recojo tipo app de transporte: estado en vivo, hora estimada,
fotos del vecino, perfil público del reciclador con estrellas y reseñas, y
calificación al terminar.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models.pc5 import Calificacion
from app.models.solicitud import Solicitud
from app.models.user import Usuario
from app.services import detalle_solicitud as det
from app.services.notificaciones import registrar

router = APIRouter()


def _solicitud_visible(db: Session, solicitud_id: int, user: Usuario) -> Solicitud:
    s = db.get(Solicitud, solicitud_id)
    if not s:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if user.rol == "admin" or s.ciudadano_id == user.id or s.reciclador_id == user.id:
        return s
    if user.rol == "reciclador" and s.estado == "pendiente":
        return s
    raise HTTPException(status_code=403, detail="No tienes acceso a esta solicitud")


@router.get("/solicitudes/{solicitud_id}/detalle", tags=["Detalle del recojo"],
            summary="Estado, hora estimada, fotos, reciclador y línea de tiempo")
def detalle(solicitud_id: int, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    return det.detalle(db, _solicitud_visible(db, solicitud_id, user))


class FotosIn(BaseModel):
    fotos: list[str] = Field(min_length=1, max_length=6)


@router.post("/solicitudes/{solicitud_id}/fotos", tags=["Detalle del recojo"], summary="Agregar fotos de lo que se va a reciclar")
def agregar_fotos(solicitud_id: int, data: FotosIn, db: Session = Depends(get_db),
                  user: Usuario = Depends(require_role("ciudadano"))):
    s = _solicitud_visible(db, solicitud_id, user)
    if s.ciudadano_id != user.id:
        raise HTTPException(status_code=403, detail="Solo el vecino que pidió el recojo puede agregar fotos")
    if s.estado in ("completada", "cancelada"):
        raise HTTPException(status_code=409, detail="Este recojo ya terminó")
    fotos = det.agregar_fotos(db, s.id, data.fotos)
    if s.reciclador_id:
        registrar(s.reciclador_id, "El vecino agregó fotos", "Mira qué material vas a recoger.", "/reciclador", tipo="fotos", db=db)
    return {"fotos": fotos}


class CalificacionIn(BaseModel):
    estrellas: int = Field(ge=1, le=5)
    comentario: str | None = Field(default=None, max_length=400)
    etiquetas: list[str] = []


@router.post("/solicitudes/{solicitud_id}/calificar", tags=["Detalle del recojo"], status_code=201,
             summary="Calificar al reciclador (1 a 5 estrellas)")
def calificar(solicitud_id: int, data: CalificacionIn, db: Session = Depends(get_db),
              user: Usuario = Depends(require_role("ciudadano"))):
    s = _solicitud_visible(db, solicitud_id, user)
    if s.ciudadano_id != user.id:
        raise HTTPException(status_code=403, detail="Solo el vecino del recojo puede calificarlo")
    if s.estado != "completada" or not s.reciclador_id:
        raise HTTPException(status_code=409, detail="Podrás calificar cuando el recojo esté completado")
    if db.query(Calificacion).filter(Calificacion.solicitud_id == s.id).first():
        raise HTTPException(status_code=409, detail="Ya calificaste este recojo")
    etiquetas = [t for t in data.etiquetas if t in det.ETIQUETAS]
    c = Calificacion(solicitud_id=s.id, ciudadano_id=user.id, reciclador_id=s.reciclador_id, estrellas=data.estrellas,
                     comentario=(data.comentario or "").strip() or None, etiquetas=",".join(etiquetas))
    db.add(c)
    db.commit()
    registrar(s.reciclador_id, f"Te calificaron con {data.estrellas} {'estrella' if data.estrellas == 1 else 'estrellas'}",
              data.comentario or "Gracias por tu trabajo.", "/perfil", tipo="calificacion", db=db)
    return {"estrellas": c.estrellas, "comentario": c.comentario, "etiquetas": etiquetas}


@router.get("/recicladores/{reciclador_id}/perfil", tags=["Detalle del recojo"],
            summary="Perfil público del reciclador: estrellas, reseñas, vehículo")
def perfil(reciclador_id: int, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    r = db.get(Usuario, reciclador_id)
    if not r or r.rol != "reciclador":
        raise HTTPException(status_code=404, detail="Reciclador no encontrado")
    return det.perfil_reciclador(db, r, resenas=20)


# ── Administración de usuarios ────────────────────────────────────────────────

def _resumen_usuarios(db: Session, usuarios: list[Usuario]) -> list[dict]:
    """Datos de cada usuario con su actividad (una consulta por tabla, no por usuario)."""
    from collections import defaultdict
    from app.services import impacto
    ids = [u.id for u in usuarios]
    sols = db.query(Solicitud).filter((Solicitud.ciudadano_id.in_(ids)) | (Solicitud.reciclador_id.in_(ids))).all() if ids else []
    como_vecino, como_reciclador = defaultdict(list), defaultdict(list)
    for s in sols:
        como_vecino[s.ciudadano_id].append(s)
        if s.reciclador_id:
            como_reciclador[s.reciclador_id].append(s)
    califs = defaultdict(list)
    for c in db.query(Calificacion).filter(Calificacion.reciclador_id.in_(ids)).all() if ids else []:
        califs[c.reciclador_id].append(c.estrellas)
    out = []
    for u in usuarios:
        propias = como_reciclador[u.id] if u.rol == "reciclador" else como_vecino[u.id]
        hechas = [s for s in propias if s.estado == "completada"]
        kg = round(sum(s.cantidad_kg or 0 for s in hechas), 1)
        ultima = max((s.fecha_actualizacion or s.fecha_creacion for s in propias if (s.fecha_actualizacion or s.fecha_creacion)), default=None)
        fila = {
            "id": u.id, "nombre": u.nombre, "correo": u.correo, "celular": u.celular, "dni": u.dni, "rol": u.rol,
            "activo": bool(u.activo), "estado_validacion": u.estado_validacion, "zona": u.zona_cobertura,
            "horario": u.disponibilidad_horaria,
            "fecha_registro": u.fecha_registro.isoformat() if u.fecha_registro else None,
            "ultima_actividad": ultima.isoformat() if ultima else None,
            "solicitudes": len(propias), "completadas": len(hechas), "kg": kg,
            "en_curso": sum(1 for s in propias if s.estado in ("pendiente", "asignada", "en_camino", "pendiente_confirmacion")),
            "canceladas": sum(1 for s in propias if s.estado == "cancelada"),
        }
        if u.rol == "ciudadano":
            fila["eco_creditos"] = round(u.eco_creditos or 0, 1)
            fila["nivel"] = impacto.nivel_para(kg)["nombre"]
        if u.rol == "reciclador":
            e = califs[u.id]
            fila["estrellas"] = round(sum(e) / len(e), 1) if e else None
            fila["resenas"] = len(e)
        out.append(fila)
    return out


@router.get("/admin/usuarios", tags=["Administración"], summary="Todos los usuarios con su actividad")
def admin_usuarios(rol: str | None = None, q: str | None = None, db: Session = Depends(get_db),
                   _: Usuario = Depends(require_role("admin"))):
    consulta = db.query(Usuario)
    if rol in ("ciudadano", "reciclador", "admin"):
        consulta = consulta.filter(Usuario.rol == rol)
    if q and q.strip():
        t = f"%{q.strip().lower()}%"
        from sqlalchemy import func, or_
        consulta = consulta.filter(or_(func.lower(Usuario.nombre).like(t), func.lower(Usuario.correo).like(t), Usuario.dni.like(t)))
    usuarios = consulta.order_by(Usuario.rol, Usuario.nombre).all()
    todos = db.query(Usuario).all()
    conteo = {
        "ciudadanos": sum(1 for u in todos if u.rol == "ciudadano"),
        "recicladores": sum(1 for u in todos if u.rol == "reciclador"),
        "recicladores_aprobados": sum(1 for u in todos if u.rol == "reciclador" and u.estado_validacion == "aprobado"),
        "pendientes": sum(1 for u in todos if u.rol == "reciclador" and u.estado_validacion == "pendiente"),
        "suspendidos": sum(1 for u in todos if not u.activo and not (u.rol == "reciclador" and u.estado_validacion in ("pendiente", "rechazado"))),
        "administradores": sum(1 for u in todos if u.rol == "admin"),
    }
    return {"conteo": conteo, "usuarios": _resumen_usuarios(db, usuarios)}


@router.get("/admin/usuarios/{usuario_id}", tags=["Administración"], summary="Ficha de un usuario y sus últimos recojos")
def admin_usuario(usuario_id: int, db: Session = Depends(get_db), _: Usuario = Depends(require_role("admin"))):
    u = db.get(Usuario, usuario_id)
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    ficha = _resumen_usuarios(db, [u])[0]
    campo = Solicitud.reciclador_id if u.rol == "reciclador" else Solicitud.ciudadano_id
    ultimas = db.query(Solicitud).filter(campo == u.id).order_by(Solicitud.id.desc()).limit(10).all()
    otros = {x.id: x.nombre for x in db.query(Usuario).filter(Usuario.id.in_({s.reciclador_id if u.rol != "reciclador" else s.ciudadano_id for s in ultimas} - {None})).all()} if ultimas else {}
    ficha["ultimos_recojos"] = [{
        "id": s.id, "material": s.tipo_residuo, "kg": s.cantidad_kg, "estado": s.estado, "fecha": s.fecha_recoleccion,
        "franja": s.franja_horaria, "direccion": s.direccion,
        "con": otros.get(s.reciclador_id if u.rol != "reciclador" else s.ciudadano_id),
    } for s in ultimas]
    if u.rol == "reciclador":
        ficha["perfil_publico"] = det.perfil_reciclador(db, u, resenas=3)
    return ficha


class ActivoIn(BaseModel):
    activo: bool


@router.put("/admin/usuarios/{usuario_id}/activo", tags=["Administración"], summary="Suspender o reactivar una cuenta")
def admin_activo(usuario_id: int, data: ActivoIn, db: Session = Depends(get_db), admin: Usuario = Depends(require_role("admin"))):
    u = db.get(Usuario, usuario_id)
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    if u.id == admin.id:
        raise HTTPException(status_code=400, detail="No puedes suspender tu propia cuenta")
    if u.rol == "reciclador" and u.estado_validacion != "aprobado":
        raise HTTPException(status_code=409, detail="Primero aprueba o rechaza a este reciclador")
    u.activo = data.activo
    db.commit()
    return {"id": u.id, "activo": u.activo}
