"""
Modelo de dominio del prototipo.

Traduce a código las entidades definidas en el Capítulo V (apartado 5.7,
"Modelo de información") de la tesis: gestión de evaluaciones y diagnóstico,
base de conocimiento de marcos y resultados de la evaluación.

Se usan dataclasses (no pydantic) porque este módulo representa el núcleo de
dominio, independiente del framework web; los schemas de la API (pydantic)
viven en app/api/schemas.py y se construyen a partir de estas clases.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional
import uuid


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


# ---------------------------------------------------------------------------
# Escalas del modelo conceptual (Capítulo IV)
# ---------------------------------------------------------------------------

class NivelValoracion(str, Enum):
    """Escala cualitativa de tres niveles (Tabla 29, Cap. IV)."""
    ALTO = "Alto"
    MEDIO = "Medio"
    BAJO = "Bajo"

    @property
    def valor_numerico(self) -> int:
        return {"Alto": 3, "Medio": 2, "Bajo": 1}[self.value]


class NivelCobertura(str, Enum):
    """Escala de cobertura de una capacidad por un marco (Tabla 23, Cap. IV)."""
    ALTO = "Alto"
    MEDIO = "Medio"
    BAJO = "Bajo"
    NO_CONTEMPLADO = "No Contemplado"

    @property
    def valor_numerico(self) -> int:
        return {"Alto": 3, "Medio": 2, "Bajo": 1, "No Contemplado": 0}[self.value]


class EstadoEvaluacion(str, Enum):
    """Estados de una evaluación (apartado 5.5, Cap. V)."""
    REGISTRO_INFORMACION = "registro_informacion"
    PROCESANDO = "procesando"
    PENDIENTE_VALIDACION = "pendiente_validacion"
    APROBADO = "aprobado"
    OBSERVADO_REPROCESO = "observado_reproceso"
    RECHAZADO = "rechazado"


# Factores de adecuación definidos en 4.7
FACTORES_ADECUACION = [
    "funcional",
    "organizacional",
    "tecnica",
    "normativa",
    "viabilidad",
]

# Escala de madurez/desarrollo de una capacidad (Tabla 21, Cap. IV)
NIVEL_MADUREZ_MIN = 1
NIVEL_MADUREZ_MAX = 5


# ---------------------------------------------------------------------------
# Organización
# ---------------------------------------------------------------------------

@dataclass
class Organizacion:
    nombre: str
    sector: str
    tamano: str  # "pequeña" | "mediana" | "grande"
    nivel_regulacion: str  # "bajo" | "medio" | "alto"
    entorno_tecnologico: str  # descripción libre / nivel: "básico" | "intermedio" | "avanzado"
    prioridades_estrategicas: list[str] = field(default_factory=list)
    id: str = field(default_factory=_new_id)
    creado_en: datetime = field(default_factory=datetime.utcnow)


# ---------------------------------------------------------------------------
# Base de conocimiento de marcos (5.7.2)
# ---------------------------------------------------------------------------

@dataclass
class PerfilAdopcionMarco:
    """
    Atributos del marco relevantes para evaluar adecuación organizacional,
    técnica, normativa y viabilidad (independientes de la cobertura funcional).
    Constituyen la "rúbrica" estable mencionada en 5.1.1 para mitigar el
    riesgo de reproducibilidad (RNF-10): son datos de la base de conocimiento,
    no generados en cada corrida.
    """
    complejidad_adopcion: str        # "alta" | "media" | "baja"
    dependencia_tecnologica: str     # "alta" | "media" | "baja"
    foco_normativo: str              # "alto" | "medio" | "bajo"
    esfuerzo_recursos: str           # "alto" | "medio" | "bajo"
    permite_certificacion: bool
    aplicable_pyme: bool             # si resulta razonable para organizaciones pequeñas


@dataclass
class VersionMarco:
    """Versión de un marco (5.7.2): caracterización efectivamente usada en evaluaciones."""
    marco_id: str
    version: str
    estado: str  # "preparacion" | "vigente" | "discontinuada"
    perfil_adopcion: PerfilAdopcionMarco
    fuentes: list[str] = field(default_factory=list)
    id: str = field(default_factory=_new_id)


@dataclass
class Marco:
    id: str
    nombre: str
    tipo: str  # p.ej. "cuerpo de conocimiento", "modelo de evaluación", "estándar"
    descripcion_breve: str
    versiones: list[VersionMarco] = field(default_factory=list)

    def version_vigente(self) -> VersionMarco:
        vigentes = [v for v in self.versiones if v.estado == "vigente"]
        if not vigentes:
            raise ValueError(f"El marco {self.id} no tiene versión vigente")
        return vigentes[0]


@dataclass
class Capacidad:
    """Capacidad organizacional del catálogo (taxonomía normalizada, 4.1)."""
    id: str
    nombre: str
    dominio: str


# ---------------------------------------------------------------------------
# Diagnóstico (5.7.1)
# ---------------------------------------------------------------------------

@dataclass
class RespuestaRelevamiento:
    capacidad_id: str
    nivel_actual: int  # 1..5, escala Tabla 21


@dataclass
class ObjetivoMejora:
    capacidad_id: str
    nivel_objetivo: int  # 1..5


@dataclass
class Brecha:
    capacidad_id: str
    estado_actual: int
    estado_objetivo: int

    @property
    def valor(self) -> int:
        """Bj = EOj − EAj (4.5)."""
        return self.estado_objetivo - self.estado_actual

    @property
    def requiere_atencion(self) -> bool:
        return self.valor > 0


# ---------------------------------------------------------------------------
# Resultados (5.7.3)
# ---------------------------------------------------------------------------

@dataclass
class ValoracionFactor:
    factor: str
    nivel: NivelValoracion
    justificacion: str
    generado_por: str  # "regla" | "ia"


@dataclass
class ResultadoAdecuacion:
    version_marco_id: str
    marco_id: str
    marco_nombre: str
    valoraciones: list[ValoracionFactor]
    pesos: dict[str, float]
    nivel_adecuacion: float  # NAm
    cobertura_capacidades_prioritarias: dict[str, NivelCobertura]


@dataclass
class Recomendacion:
    tipo: str  # "individual" | "combinada"
    marcos_recomendados: list[str]  # marco_id
    justificacion: str
    proximidad_detectada: bool


@dataclass
class AccionRoadmap:
    id: str
    titulo: str
    descripcion: str
    capacidad_id: str
    brecha: int
    marco_referencia: str
    prioridad: str  # "alta" | "media" | "baja"
    fase: int


@dataclass
class Roadmap:
    acciones: list[AccionRoadmap]


@dataclass
class ResultadoConsolidado:
    brechas: list[Brecha]
    ranking: list[ResultadoAdecuacion]
    recomendacion: Recomendacion
    roadmap: Roadmap
    explicacion_general: str


@dataclass
class Evaluacion:
    organizacion_id: str
    id: str = field(default_factory=_new_id)
    estado: EstadoEvaluacion = EstadoEvaluacion.REGISTRO_INFORMACION
    respuestas: list[RespuestaRelevamiento] = field(default_factory=list)
    objetivos: list[ObjetivoMejora] = field(default_factory=list)
    resultado: Optional[ResultadoConsolidado] = None
    observaciones_validacion: Optional[str] = None
    creado_en: datetime = field(default_factory=datetime.utcnow)
    procesado_en: Optional[datetime] = None
    validado_en: Optional[datetime] = None
