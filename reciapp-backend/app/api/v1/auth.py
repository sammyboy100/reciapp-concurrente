from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.core.config import ACCESS_TOKEN_EXPIRE_MINUTES
from app.core.security import create_access_token, verify_password
from app.crud import crud_user
from app.db.session import get_db
from app.schemas.user import RecicladorCreate, TokenOut, UsuarioCreate, UsuarioOut

router = APIRouter()


@router.post("/register", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def register_ciudadano(data: UsuarioCreate, db: Session = Depends(get_db)):
    if crud_user.get_by_correo(db, data.correo):
        raise HTTPException(status_code=400, detail="El correo ya está registrado")
    if data.dni and crud_user.get_by_dni(db, data.dni):
        raise HTTPException(status_code=400, detail="El DNI ya está registrado")
    data.rol = "ciudadano"
    return crud_user.create_ciudadano(db, data)


@router.post("/register/reciclador", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def register_reciclador(data: RecicladorCreate, db: Session = Depends(get_db)):
    if crud_user.get_by_correo(db, data.correo):
        raise HTTPException(status_code=400, detail="El correo ya está registrado")
    if data.dni and crud_user.get_by_dni(db, data.dni):
        raise HTTPException(status_code=400, detail="El DNI ya está registrado")
    return crud_user.create_reciclador(db, data)


@router.post(
    "/login",
    response_model=TokenOut,
    summary="Iniciar sesión",
    description="Ingresa tu **correo** en el campo *username* y tu **contraseña**.",
)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    usuario = crud_user.get_by_correo(db, form.username)
    invalid = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales incorrectas")

    if not usuario or not verify_password(form.password, usuario.contrasena):
        raise invalid

    if not usuario.activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cuenta pendiente de validación o desactivada",
        )

    token = create_access_token(
        data={"sub": str(usuario.id)},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenOut(access_token=token)


# ── Recuperar contraseña (PC4) ────────────────────────────────────────────────
import logging
import secrets
from datetime import datetime, timezone

from pydantic import BaseModel, EmailStr, field_validator

from app.core.config import DEMO_RECUPERACION
from app.core.security import get_password_hash
from app.models.pc4 import CodigoRecuperacion

log = logging.getLogger("reciapp.recuperacion")
MSG_GENERICO = "Si el correo está registrado, te enviamos un código de 6 dígitos. Vence en 15 minutos."


class RecuperarIn(BaseModel):
    correo: EmailStr


class RestablecerIn(BaseModel):
    correo: EmailStr
    codigo: str
    nueva: str

    @field_validator("nueva")
    @classmethod
    def fuerza(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres")
        return v


def _ahora():
    return datetime.now(timezone.utc)


def _aware(d):
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


@router.post("/recuperar", summary="Pedir un código para cambiar la contraseña")
def recuperar(data: RecuperarIn, db: Session = Depends(get_db)):
    # Misma respuesta exista o no el correo: no revela qué cuentas existen.
    usuario = crud_user.get_by_correo(db, data.correo)
    out = {"mensaje": MSG_GENERICO}
    if usuario:
        db.query(CodigoRecuperacion).filter(CodigoRecuperacion.usuario_id == usuario.id,
                                            CodigoRecuperacion.usado.is_(False)).update({"usado": True})
        codigo = f"{secrets.randbelow(10**6):06d}"
        db.add(CodigoRecuperacion(usuario_id=usuario.id, codigo_hash=get_password_hash(codigo),
                                  expira=_ahora() + timedelta(minutes=15)))
        db.commit()
        # Sin servidor de correo en la demo: el código queda en el log del backend.
        print(f"[ReciApp] Código de recuperación para {usuario.correo}: {codigo}", flush=True)
        if DEMO_RECUPERACION:
            out["codigo_demo"] = codigo
    return out


@router.post("/restablecer", summary="Cambiar la contraseña con el código recibido")
def restablecer(data: RestablecerIn, db: Session = Depends(get_db)):
    error = HTTPException(status_code=400, detail="El código no es válido o ya venció. Pide uno nuevo.")
    usuario = crud_user.get_by_correo(db, data.correo)
    if not usuario:
        raise error
    cod = (db.query(CodigoRecuperacion)
           .filter(CodigoRecuperacion.usuario_id == usuario.id, CodigoRecuperacion.usado.is_(False))
           .order_by(CodigoRecuperacion.id.desc()).first())
    if not cod or _aware(cod.expira) < _ahora() or cod.intentos >= 5:
        raise error
    if not verify_password(data.codigo.strip(), cod.codigo_hash):
        cod.intentos += 1
        db.commit()
        raise error
    cod.usado = True
    usuario.contrasena = get_password_hash(data.nueva)
    db.commit()
    return {"mensaje": "Listo, ya puedes iniciar sesión con tu nueva contraseña."}
