"""
Tablas SQLAlchemy (incremento: persistencia real).

Cada tabla es el equivalente persistente de una entidad de app/core/models.py
(el núcleo de dominio sigue expresado en dataclasses, sin dependencias de
SQLAlchemy; la conversión ORM <-> dataclass vive en app/db/repository.py).
"""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class UserORM(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    nombre: Mapped[str] = mapped_column(String(255))
    password_hash: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(32), default="CONSULTANT")
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class OrganizacionORM(Base):
    __tablename__ = "organizaciones"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    nombre: Mapped[str] = mapped_column(String(255), index=True)
    nombre_normalizado: Mapped[str] = mapped_column(String(255), index=True)
    sector: Mapped[str] = mapped_column(String(255))
    nivel_regulacion: Mapped[str] = mapped_column(String(16))
    pais: Mapped[str] = mapped_column(String(120), index=True)
    localidad: Mapped[str] = mapped_column(String(120), index=True)
    codigo_postal: Mapped[str] = mapped_column(String(32))
    telefono: Mapped[str | None] = mapped_column(String(64), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    entorno_tecnologico_nivel: Mapped[int] = mapped_column(Integer, default=2)
    entorno_tecnologico_descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    cantidad_personas: Mapped[int | None] = mapped_column(Integer, nullable=True)
    categoria_tamano: Mapped[str] = mapped_column(String(16), default="mediana")
    activa: Mapped[bool] = mapped_column(Boolean, default=True)

    # Datos del relevamiento usados para la ponderación de factores de
    # adecuación (Anexo B.9, Tabla B.29). Ver docstring en app/core/models.py.
    cantidad_sedes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    opera_en_mas_de_un_pais: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    cantidad_sistemas_criticos: Mapped[int | None] = mapped_column(Integer, nullable=True)
    intercambios_automatizados: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    conviven_sistemas_heredados_y_nube: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    organismo_control_audita: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    certificacion_exigida: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    trata_datos_sensibles: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    personal_gestion_datos: Mapped[int | None] = mapped_column(Integer, nullable=True)
    presupuesto_asignado: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    creado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)
    actualizado_en: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    actualizado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)

    prioridades: Mapped[list["PrioridadORM"]] = relationship(
        back_populates="organizacion", cascade="all, delete-orphan", order_by="PrioridadORM.orden"
    )
    evaluaciones: Mapped[list["EvaluacionORM"]] = relationship(back_populates="organizacion")
    documentos: Mapped[list["DocumentoORM"]] = relationship(
        back_populates="organizacion", cascade="all, delete-orphan", order_by="DocumentoORM.creado_en"
    )


class PrioridadORM(Base):
    __tablename__ = "prioridades_estrategicas"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    organizacion_id: Mapped[str] = mapped_column(ForeignKey("organizaciones.id"), index=True)
    texto: Mapped[str] = mapped_column(String(255))
    orden: Mapped[int] = mapped_column(Integer)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    horizonte: Mapped[str | None] = mapped_column(String(16), nullable=True)

    organizacion: Mapped[OrganizacionORM] = relationship(back_populates="prioridades")


class EvaluacionORM(Base):
    __tablename__ = "evaluaciones"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    organizacion_id: Mapped[str] = mapped_column(ForeignKey("organizaciones.id"), index=True)
    # Número secuencial dentro de la organización (1, 2, 3…); ver Evaluacion.numero.
    numero: Mapped[int] = mapped_column(Integer, default=0)
    estado: Mapped[str] = mapped_column(String(32), index=True, default="registro_informacion")
    # Estructuras ricas y anidadas (resultado consolidado, contexto) se
    # guardan como JSON: son productos de un cálculo ya validado por sus
    # propios tests (app/core), no datos que se consulten por campo desde
    # SQL en este incremento.
    resultado_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    contexto_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Ajustes del consultor al nivel de los factores de adecuación (Anexo B.9):
    # {factor: {"nivel": int, "justificacion": str, "ajustado_por": str|None,
    # "ajustado_en": str}}. Ver docstring de Evaluacion.ajustes_pesos.
    ajustes_pesos_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Pesos y detalle del paso rápido de ponderación (sin IA), previo a la
    # evaluación final. Ver EstadoEvaluacion.PONDERACION_PENDIENTE.
    pesos_pendientes_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    detalle_pesos_pendiente_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    observaciones_validacion: Mapped[str | None] = mapped_column(Text, nullable=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    creado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)
    actualizado_en: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    actualizado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)
    procesado_en: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    validado_en: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    organizacion: Mapped[OrganizacionORM] = relationship(back_populates="evaluaciones")
    respuestas: Mapped[list["RespuestaORM"]] = relationship(
        back_populates="evaluacion", cascade="all, delete-orphan"
    )
    objetivos: Mapped[list["ObjetivoORM"]] = relationship(
        back_populates="evaluacion", cascade="all, delete-orphan"
    )


class RespuestaORM(Base):
    __tablename__ = "respuestas"
    __table_args__ = (UniqueConstraint("evaluacion_id", "capacidad_id", name="uq_respuesta_capacidad"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    evaluacion_id: Mapped[str] = mapped_column(ForeignKey("evaluaciones.id"), index=True)
    capacidad_id: Mapped[str] = mapped_column(String(64))
    nivel_actual: Mapped[int] = mapped_column(Integer)
    justificacion: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidencia: Mapped[str | None] = mapped_column(Text, nullable=True)
    observacion: Mapped[str | None] = mapped_column(Text, nullable=True)

    evaluacion: Mapped[EvaluacionORM] = relationship(back_populates="respuestas")


class ObjetivoORM(Base):
    __tablename__ = "objetivos"
    __table_args__ = (UniqueConstraint("evaluacion_id", "capacidad_id", name="uq_objetivo_capacidad"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    evaluacion_id: Mapped[str] = mapped_column(ForeignKey("evaluaciones.id"), index=True)
    capacidad_id: Mapped[str] = mapped_column(String(64))
    nivel_objetivo: Mapped[int] = mapped_column(Integer)
    justificacion: Mapped[str | None] = mapped_column(Text, nullable=True)

    evaluacion: Mapped[EvaluacionORM] = relationship(back_populates="objetivos")


class DocumentoORM(Base):
    """
    Documentos de respaldo adjuntados al registrar/consultar una
    organización. El archivo en sí se guarda en disco (ver
    app/db/storage.py); esta tabla solo indexa sus metadatos.
    """
    __tablename__ = "documentos"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    organizacion_id: Mapped[str] = mapped_column(ForeignKey("organizaciones.id"), index=True)
    nombre_original: Mapped[str] = mapped_column(String(255))
    nombre_archivo: Mapped[str] = mapped_column(String(64))  # nombre en disco (único, sin depender del original)
    tipo_mime: Mapped[str | None] = mapped_column(String(120), nullable=True)
    tamano_bytes: Mapped[int] = mapped_column(Integer, default=0)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    creado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)

    organizacion: Mapped[OrganizacionORM] = relationship(back_populates="documentos")


class ParametroConfiguracionORM(Base):
    """
    Historial versionado de los umbrales configurables (ver
    app/core/configuracion.py). Nunca se actualiza una fila existente: cada
    cambio inserta una nueva, y el valor vigente de una clave es el de la
    fila más reciente (mayor creado_en) para esa clave.
    """
    __tablename__ = "parametros_configuracion"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    clave: Mapped[str] = mapped_column(String(64), index=True)
    valor: Mapped[float] = mapped_column(Float)
    nota: Mapped[str | None] = mapped_column(Text, nullable=True)
    creado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class MarcoORM(Base):
    """
    Catálogo de marcos (5.7.2). En este incremento se administran versiones
    de los seis marcos ya analizados (Cap. IV); agregar marcos nuevos queda
    fuera de alcance (línea futura, apartado 9.4).
    """
    __tablename__ = "marcos"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    nombre: Mapped[str] = mapped_column(String(255))
    tipo: Mapped[str] = mapped_column(String(255))
    descripcion_breve: Mapped[str] = mapped_column(Text)

    versiones: Mapped[list["VersionMarcoORM"]] = relationship(
        back_populates="marco", cascade="all, delete-orphan", order_by="VersionMarcoORM.creado_en"
    )


class VersionMarcoORM(Base):
    """
    Caracterización completa de una versión de marco (5.7.2 / Anexo C.1):
    perfil de adopción, fuentes y cobertura. Nunca se sobrescribe por una
    incorporación nueva (eso crea otra fila); una corrección sí modifica la
    fila, pero deja constancia en CorreccionVersionMarcoORM.
    """
    __tablename__ = "versiones_marco"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    marco_id: Mapped[str] = mapped_column(ForeignKey("marcos.id"), index=True)
    version: Mapped[str] = mapped_column(String(120))
    estado: Mapped[str] = mapped_column(String(16))  # "preparacion" | "vigente" | "discontinuada"
    complejidad_adopcion: Mapped[str] = mapped_column(String(16))
    dependencia_tecnologica: Mapped[str] = mapped_column(String(16))
    foco_normativo: Mapped[str] = mapped_column(String(16))
    esfuerzo_recursos: Mapped[str] = mapped_column(String(16))
    permite_certificacion: Mapped[bool] = mapped_column(Boolean, default=False)
    aplicable_pyme: Mapped[bool] = mapped_column(Boolean, default=True)
    fuentes_json: Mapped[str] = mapped_column(Text)  # list[str] (RF-18: toda versión exige sus fuentes)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    creado_por: Mapped[str | None] = mapped_column(String(32), nullable=True)

    marco: Mapped[MarcoORM] = relationship(back_populates="versiones")
    cobertura: Mapped[list["CoberturaVersionMarcoORM"]] = relationship(
        back_populates="version_marco", cascade="all, delete-orphan"
    )


class CoberturaVersionMarcoORM(Base):
    """Cobertura de una versión de marco sobre cada capacidad del catálogo (Tabla 23)."""
    __tablename__ = "cobertura_version_marco"
    __table_args__ = (UniqueConstraint("version_marco_id", "capacidad_id", name="uq_cobertura_capacidad"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    version_marco_id: Mapped[str] = mapped_column(ForeignKey("versiones_marco.id"), index=True)
    capacidad_id: Mapped[str] = mapped_column(String(64))
    nivel: Mapped[str] = mapped_column(String(16))  # "Alto" | "Medio" | "Bajo" | "No Contemplado"

    version_marco: Mapped[VersionMarcoORM] = relationship(back_populates="cobertura")


class CorreccionVersionMarcoORM(Base):
    """Historial de correcciones sobre una versión de marco (Anexo C.1)."""
    __tablename__ = "correcciones_version_marco"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    version_marco_id: Mapped[str] = mapped_column(ForeignKey("versiones_marco.id"), index=True)
    campo: Mapped[str] = mapped_column(String(64))
    valor_anterior: Mapped[str] = mapped_column(Text)
    valor_nuevo: Mapped[str] = mapped_column(Text)
    usuario_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class AuditEventORM(Base):
    __tablename__ = "audit_events"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    entidad: Mapped[str] = mapped_column(String(32), index=True)
    entidad_id: Mapped[str] = mapped_column(String(32), index=True)
    accion: Mapped[str] = mapped_column(String(32))
    usuario_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    detalle: Mapped[str | None] = mapped_column(Text, nullable=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
