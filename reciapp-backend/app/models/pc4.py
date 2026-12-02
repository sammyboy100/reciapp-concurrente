"""PC4 · Tablas nuevas: canje de eco-créditos, historial de notificaciones y
códigos de recuperación de contraseña.

Son tablas nuevas (no columnas en tablas existentes) para que create_all()
las agregue también en bases que ya tienen datos, sin migraciones.
"""
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.sql import func

from app.models.base import Base


class Canje(Base):
    __tablename__ = "canjes"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False, index=True)
    recompensa_id = Column(String(60), nullable=False)
    recompensa_nombre = Column(String(140), nullable=False)
    creditos = Column(Float, nullable=False)
    codigo = Column(String(20), unique=True, nullable=False, index=True)
    estado = Column(String(20), nullable=False, default="emitido")   # emitido | usado
    fecha = Column(DateTime(timezone=True), server_default=func.now())


class Notificacion(Base):
    __tablename__ = "notificaciones"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False, index=True)
    tipo = Column(String(50), nullable=False)
    titulo = Column(String(140), nullable=False)
    cuerpo = Column(String(400), nullable=False, default="")
    enlace = Column(String(200), nullable=True)
    leida = Column(Boolean, nullable=False, default=False)
    fecha = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class CodigoRecuperacion(Base):
    __tablename__ = "codigos_recuperacion"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False, index=True)
    codigo_hash = Column(String(255), nullable=False)
    expira = Column(DateTime(timezone=True), nullable=False)
    intentos = Column(Integer, nullable=False, default=0)
    usado = Column(Boolean, nullable=False, default=False)
