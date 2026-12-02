"""Tablas para el detalle del recojo: datos extra que deja el vecino (fotos,
observaciones, si necesita ayuda o bolsas), calificaciones al reciclador y
correos enviados (comprobantes de canje).

Como en pc4, son tablas nuevas para que create_all() las agregue en bases que
ya tienen datos (el volumen de Docker) sin migraciones.
"""
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.sql import func

from app.models.base import Base


class SolicitudExtra(Base):
    __tablename__ = "solicitud_extras"

    id = Column(Integer, primary_key=True, index=True)
    solicitud_id = Column(Integer, ForeignKey("solicitudes.id"), nullable=False, unique=True, index=True)
    observaciones = Column(String(500), nullable=True)
    referencia = Column(String(200), nullable=True)
    opciones = Column(String(300), nullable=False, default="")   # claves separadas por coma
    materiales = Column(String(200), nullable=True)              # materiales adicionales al principal, separados por coma
    fotos = Column(Text, nullable=False, default="")             # URLs separadas por salto de línea


class Calificacion(Base):
    __tablename__ = "calificaciones"

    id = Column(Integer, primary_key=True, index=True)
    solicitud_id = Column(Integer, ForeignKey("solicitudes.id"), nullable=False, unique=True, index=True)
    ciudadano_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False, index=True)
    reciclador_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False, index=True)
    estrellas = Column(Integer, nullable=False)
    comentario = Column(String(400), nullable=True)
    etiquetas = Column(String(200), nullable=False, default="")
    fecha = Column(DateTime(timezone=True), server_default=func.now())


class Correo(Base):
    __tablename__ = "correos"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False, index=True)
    para = Column(String(120), nullable=False)
    asunto = Column(String(200), nullable=False)
    html = Column(Text, nullable=False)
    estado = Column(String(20), nullable=False, default="enviado")   # enviado | simulado | error
    fecha = Column(DateTime(timezone=True), server_default=func.now())
