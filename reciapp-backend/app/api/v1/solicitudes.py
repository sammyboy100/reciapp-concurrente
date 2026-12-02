from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user, require_role
from app.crud import crud_perfil, crud_solicitud, crud_user
from app.db.session import get_db
from app.models.user import Usuario
from app.schemas.solicitud import SolicitudCreate, SolicitudListaOut, SolicitudOut
from app.services import operaciones as ops
from app.services import detalle_solicitud as det
from app.services.asignacion import programar_asignacion_fallback, trigger_asignacion
from app.websockets.manager import manager

router = APIRouter()


def _ejecutar(fn, *args):
    """Traduce los errores de negocio de app.services.operaciones a HTTP."""
    try:
        return fn(*args)
    except ops.OperacionError as e:
        raise HTTPException(status_code=e.status, detail=e.detalle)


@router.post(
    "",
    response_model=SolicitudListaOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear solicitud de recolección",
)
def crear_solicitud(
    data: SolicitudCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("ciudadano")),
):
    solicitud = crud_solicitud.create(db, data, current_user.id)
    det.guardar_extras(db, solicitud.id, data.observaciones, data.referencia, data.opciones, data.fotos,
                       data.materiales, data.tipo_residuo)
    # Personalización continua: el perfil aprende material, franja, dirección y ritmo
    crud_perfil.registrar_evento(db, current_user.id, "solicitud_creada", {
        "tipo_residuo": solicitud.tipo_residuo, "cantidad_kg": solicitud.cantidad_kg,
        "franja_horaria": solicitud.franja_horaria, "direccion": solicitud.direccion,
        "latitud": solicitud.latitud, "longitud": solicitud.longitud,
        "canal": data.canal or "tactil", "duracion_seg": data.duracion_seg,
    })

    # Queda visible para que cualquier reciclador la tome; si nadie lo hace,
    # programar_asignacion_fallback la asignará automáticamente más tarde.
    for r in crud_user.get_recicladores_activos(db):
        manager.notify_from_thread(r.id, {
            "tipo": "solicitud_disponible",
            "solicitud_id": solicitud.id,
            "ciudadano_id": solicitud.ciudadano_id,
            "tipo_residuo": solicitud.tipo_residuo,
            "cantidad_kg": solicitud.cantidad_kg,
            "direccion": solicitud.direccion,
            "fecha_recoleccion": solicitud.fecha_recoleccion,
            "franja_horaria": solicitud.franja_horaria,
            "latitud": solicitud.latitud,
            "longitud": solicitud.longitud,
            "opciones": [o for o in (data.opciones or []) if o in det.OPCIONES],
            "observaciones": data.observaciones,
        })
    programar_asignacion_fallback(solicitud.id)
    return det.enriquecer(db, [solicitud])[0]


@router.get(
    "",
    response_model=list[SolicitudListaOut],
    summary="Listar mis solicitudes",
)
def listar_solicitudes(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    if current_user.rol == "reciclador":
        return det.enriquecer(db, crud_solicitud.get_by_reciclador(db, current_user.id))
    return det.enriquecer(db, crud_solicitud.get_by_ciudadano(db, current_user.id))


@router.get(
    "/disponibles",
    response_model=list[SolicitudListaOut],
    summary="Listar solicitudes pendientes que cualquier reciclador puede tomar",
)
def listar_disponibles(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("reciclador")),
):
    return det.enriquecer(db, crud_solicitud.get_pendientes(db))


@router.put(
    "/{solicitud_id}/tomar",
    response_model=SolicitudOut,
    summary="Reciclador toma una solicitud disponible (queda en camino de inmediato)",
)
def tomar_solicitud(
    solicitud_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("reciclador")),
):
    return _ejecutar(ops.tomar, db, solicitud_id, current_user)


@router.get(
    "/{solicitud_id}",
    response_model=SolicitudOut,
    summary="Obtener detalle de una solicitud",
)
def obtener_solicitud(
    solicitud_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    solicitud = crud_solicitud.get_by_id(db, solicitud_id)
    if not solicitud:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")

    if current_user.rol == "admin":
        return solicitud
    if current_user.rol == "ciudadano" and solicitud.ciudadano_id == current_user.id:
        return solicitud
    if current_user.rol == "reciclador" and solicitud.reciclador_id == current_user.id:
        return solicitud

    raise HTTPException(status_code=403, detail="No tienes acceso a esta solicitud")


@router.put(
    "/{solicitud_id}/aceptar",
    response_model=SolicitudOut,
    summary="Reciclador acepta la solicitud asignada",
)
def aceptar_solicitud(
    solicitud_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("reciclador")),
):
    return _ejecutar(ops.aceptar, db, solicitud_id, current_user)


@router.put(
    "/{solicitud_id}/rechazar",
    response_model=SolicitudOut,
    summary="Reciclador rechaza la solicitud; se dispara reasignación automática",
)
def rechazar_solicitud(
    solicitud_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("reciclador")),
):
    # trigger_asignacion se resuelve aquí (no en ops) para poder simularlo en las pruebas
    def en_segundo_plano(_fn, *args):
        background_tasks.add_task(trigger_asignacion, *args)
    return _ejecutar(ops.rechazar, db, solicitud_id, current_user, en_segundo_plano)


@router.put(
    "/{solicitud_id}/confirmar",
    response_model=SolicitudOut,
    summary="Ciudadano confirma la recolección — acredita eco-créditos y marca completada",
)
def confirmar_recoleccion(
    solicitud_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("ciudadano")),
):
    return _ejecutar(ops.confirmar_entrega, db, solicitud_id, current_user)[0]


@router.put(
    "/{solicitud_id}/cancelar",
    response_model=SolicitudOut,
    summary="Ciudadano cancela una solicitud que aún no sale (pendiente o asignada)",
)
def cancelar_solicitud(
    solicitud_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_role("ciudadano")),
):
    return _ejecutar(ops.cancelar, db, solicitud_id, current_user)
