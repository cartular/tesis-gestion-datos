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
    # Pesos y brechas ya calculados (sin IA, instantáneo); el consultor puede
    # revisarlos o ajustarlos antes de disparar la evaluación final (que sí
    # usa el componente de IA y puede tardar varios minutos).
    PONDERACION_PENDIENTE = "ponderacion_pendiente"
    PROCESANDO = "procesando"
    PENDIENTE_VALIDACION = "pendiente_validacion"
    APROBADO = "aprobado"
    OBSERVADO_REPROCESO = "observado_reproceso"
    RECHAZADO = "rechazado"


# Equivalencia visual en español (incremento: gestión de evaluaciones) entre
# los estados detallados ya existentes (que se conservan sin cambios, 5.5) y
# los tres estados mínimos pedidos: Borrador / En progreso / Finalizada.
ESTADO_EVALUACION_LABEL: dict[str, str] = {
    EstadoEvaluacion.REGISTRO_INFORMACION.value: "Borrador",
    EstadoEvaluacion.PONDERACION_PENDIENTE.value: "En progreso",
    EstadoEvaluacion.PROCESANDO.value: "En progreso",
    EstadoEvaluacion.PENDIENTE_VALIDACION.value: "Finalizada",
    EstadoEvaluacion.APROBADO.value: "Validada",
    EstadoEvaluacion.OBSERVADO_REPROCESO.value: "En progreso",
    EstadoEvaluacion.RECHAZADO.value: "Finalizada",
}

# Admite seguir editando respuestas/objetivos del diagnóstico (PATCH
# /respuestas). Incluye PONDERACION_PENDIENTE: el consultor puede volver
# al diagnóstico y cambiar una respuesta incluso después de calcular la
# ponderación (no hay IA de por medio todavía); si lo hace, los pesos
# mostrados quedan desactualizados hasta que vuelva a tocar "Calcular
# ponderación", que siempre recalcula desde cero.
ESTADOS_EVALUACION_ACTIVOS = {
    EstadoEvaluacion.REGISTRO_INFORMACION.value,
    EstadoEvaluacion.PONDERACION_PENDIENTE.value,
    EstadoEvaluacion.OBSERVADO_REPROCESO.value,
}

# Para el chequeo de "evaluación activa" de una organización (evitar
# duplicados). Hoy coincide con ESTADOS_EVALUACION_ACTIVOS, pero se deja
# como alias propio porque representan cosas distintas (podrían volver a
# divergir si se agrega un estado editable que no deba contar como "en
# curso" para ese chequeo, o viceversa).
ESTADOS_EVALUACION_EN_CURSO = set(ESTADOS_EVALUACION_ACTIVOS)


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
# Usuarios y acceso (incremento: acceso y menú principal)
# ---------------------------------------------------------------------------

class RolUsuario(str, Enum):
    CONSULTANT = "CONSULTANT"
    ADMIN = "ADMIN"


@dataclass
class Usuario:
    email: str
    nombre: str
    password_hash: str
    rol: RolUsuario = RolUsuario.CONSULTANT
    activo: bool = True
    id: str = field(default_factory=_new_id)
    creado_en: datetime = field(default_factory=datetime.utcnow)


# ---------------------------------------------------------------------------
# Organización
# ---------------------------------------------------------------------------

# Umbrales de categoría de tamaño (configurables). Se aplican una sola vez al
# registrar/editar la organización y el resultado (categoria_tamano) queda
# grabado en el registro: cambiar estos umbrales después no reescribe
# organizaciones ni evaluaciones ya existentes.
UMBRALES_CATEGORIA_TAMANO: list[tuple[int, str]] = [
    (10, "micro"),
    (50, "pequeña"),
    (250, "mediana"),
]
CATEGORIA_TAMANO_DEFAULT = "grande"

# Descriptores de la escala de entorno tecnológico (apartado 3, "Entorno
# tecnológico" del incremento). Escala ordinal de complejidad/consolidación
# tecnológica: no es una medición exacta ni sustituye el relevamiento
# profesional.
ENTORNO_TECNOLOGICO_LABELS: dict[int, str] = {
    1: "1 - Inicial",
    2: "2 - Básico",
    3: "3 - Estandarizado",
    4: "4 - Integrado",
    5: "5 - Avanzado",
}
ENTORNO_TECNOLOGICO_DESCRIPCIONES: dict[int, str] = {
    1: "Predominan tareas manuales, archivos aislados y herramientas sin integración.",
    2: "Existen sistemas digitales, pero funcionan de forma fragmentada y con integraciones limitadas.",
    3: "Los sistemas principales están identificados, existen procedimientos definidos y algunas integraciones estables.",
    4: "Existe interoperabilidad entre sistemas, automatización relevante, controles consistentes y una arquitectura tecnológica gestionada.",
    5: "Existe una plataforma tecnológica escalable, automatización extensa, monitoreo, integración gobernada y capacidades avanzadas de datos o analítica.",
}

HORIZONTES_PRIORIDAD = ["corto", "mediano", "largo"]

PRIORIDADES_ESTRATEGICAS_CATALOGO = [
    "mejorar la calidad de los datos",
    "fortalecer la gobernanza",
    "asegurar el cumplimiento normativo",
    "mejorar la seguridad y privacidad",
    "integrar sistemas y fuentes de datos",
    "mejorar la disponibilidad y accesibilidad",
    "optimizar la toma de decisiones",
    "desarrollar capacidades analíticas",
    "reducir costos e ineficiencias",
    "definir roles y responsabilidades",
    "gestionar datos maestros",
    "modernizar la arquitectura de datos",
]


def derivar_categoria_tamano(cantidad_personas: int) -> str:
    """Deriva la categoría operativa (no legal/fiscal) a partir de la cantidad de personas."""
    for tope, categoria in UMBRALES_CATEGORIA_TAMANO:
        if cantidad_personas <= tope:
            return categoria
    return CATEGORIA_TAMANO_DEFAULT


def _categoria_tamano_legacy(categoria_tamano: str) -> str:
    """
    Adapta la categoría de 4 niveles (micro/pequeña/mediana/grande) a la
    escala de 3 niveles que ya consume el motor de recomendación
    (app/core/adequacy.py, app/core/weighting.py) sin modificar ese código:
    "micro" se trata como "pequeña" a los efectos del cálculo de adecuación.
    """
    return "pequeña" if categoria_tamano == "micro" else categoria_tamano


def _entorno_tecnologico_legacy(nivel: int) -> str:
    """
    Adapta la escala de entorno tecnológico de 5 niveles (nueva) a la escala
    de 3 niveles que ya consume el motor ("basico"/"intermedio"/"avanzado"),
    sin modificar app/core/adequacy.py ni app/core/weighting.py.
    """
    if nivel <= 2:
        return "basico"
    if nivel == 3:
        return "intermedio"
    return "avanzado"


@dataclass
class PrioridadEstrategica:
    texto: str
    orden: int
    descripcion: Optional[str] = None
    horizonte: Optional[str] = None  # "corto" | "mediano" | "largo"
    id: str = field(default_factory=_new_id)


@dataclass
class Organizacion:
    """
    IMPORTANTE (compatibilidad): `tamano`, `entorno_tecnologico` y
    `prioridades_estrategicas` se conservan como campos reales del
    constructor, con los mismos nombres y semántica que ya consumían
    app/core/adequacy.py y app/core/weighting.py (motor sin modificar) y que
    ya usaban tests/test_engine.py y el resto del prototipo original. El
    incremento no los reemplaza: agrega los campos nuevos al lado y, cuando
    la organización se crea desde el formulario nuevo (con
    entorno_tecnologico_nivel y cantidad_personas), la capa de API
    (app/api/main.py) calcula `tamano`/`entorno_tecnologico` a partir de
    ellos con `derivar_tamano_legacy`/`derivar_entorno_legacy` antes de
    instanciar esta clase, en vez de duplicar esa lógica acá.
    """
    nombre: str
    sector: str
    tamano: str  # "pequeña" | "mediana" | "grande" — lo usa el motor, sin cambios
    nivel_regulacion: str  # "bajo" | "medio" | "alto" — lo usa el motor, sin cambios
    entorno_tecnologico: str  # "basico" | "intermedio" | "avanzado" — lo usa el motor, sin cambios
    prioridades_estrategicas: list[str] = field(default_factory=list)
    id: str = field(default_factory=_new_id)
    creado_en: datetime = field(default_factory=datetime.utcnow)

    # --- Campos nuevos del incremento (opcionales: no rompen instancias
    # existentes construidas solo con los campos de arriba) --------------
    pais: str = ""
    localidad: str = ""
    codigo_postal: str = ""
    telefono: Optional[str] = None
    email: Optional[str] = None
    entorno_tecnologico_nivel: int = 2
    entorno_tecnologico_descripcion: Optional[str] = None
    cantidad_personas: Optional[int] = None
    categoria_tamano: str = "mediana"
    prioridades: list[PrioridadEstrategica] = field(default_factory=list)
    activa: bool = True
    creado_por: Optional[str] = None  # Usuario.id
    actualizado_en: Optional[datetime] = None
    actualizado_por: Optional[str] = None

    # --- Datos del relevamiento usados para la ponderación de factores de
    # adecuación (Anexo B.9, Tabla B.29). Quedan en None cuando el dato no
    # pudo relevarse: en ese caso el factor correspondiente conserva el
    # nivel 2 y la herramienta señala que su ponderación tiene sustento
    # parcial (ver app/core/weighting.py). --------------------------------
    cantidad_sedes: Optional[int] = None
    opera_en_mas_de_un_pais: Optional[bool] = None
    cantidad_sistemas_criticos: Optional[int] = None
    intercambios_automatizados: Optional[bool] = None
    conviven_sistemas_heredados_y_nube: Optional[bool] = None
    organismo_control_audita: Optional[bool] = None
    certificacion_exigida: Optional[bool] = None
    trata_datos_sensibles: Optional[bool] = None
    personal_gestion_datos: Optional[int] = None
    presupuesto_asignado: Optional[bool] = None


@dataclass
class Documento:
    """Documento de respaldo adjuntado a una organización (relevamientos,
    organigramas, políticas u otra documentación de referencia)."""
    organizacion_id: str
    nombre_original: str
    nombre_archivo: str  # nombre único en disco, ver app/db/storage.py
    tipo_mime: Optional[str] = None
    tamano_bytes: int = 0
    creado_por: Optional[str] = None
    id: str = field(default_factory=_new_id)
    creado_en: datetime = field(default_factory=datetime.utcnow)


def derivar_tamano_legacy(categoria_tamano: str) -> str:
    """Ver docstring de Organizacion: calcula el `tamano` (3 niveles) que consume el motor."""
    return _categoria_tamano_legacy(categoria_tamano)


def derivar_entorno_legacy(entorno_tecnologico_nivel: int) -> str:
    """Ver docstring de Organizacion: calcula el `entorno_tecnologico` (3 niveles) que consume el motor."""
    return _entorno_tecnologico_legacy(entorno_tecnologico_nivel)


# ---------------------------------------------------------------------------
# Auditoría
# ---------------------------------------------------------------------------

@dataclass
class ParametroConfiguracion:
    """
    Un valor versionado de un umbral configurable (apartado 4.8.3 y Anexo
    B.9, Tabla B.30: ver app/core/configuracion.py para el catálogo y el
    criterio de qué umbrales se exponen acá). Nunca se sobrescribe: cada
    cambio agrega una fila nueva con una marca de tiempo posterior, y el
    valor vigente es el más reciente para esa clave (misma lógica de
    conservación histórica que el apartado 5.7.4 aplica a los marcos).
    """
    clave: str
    valor: float
    nota: Optional[str] = None
    creado_por: Optional[str] = None
    id: str = field(default_factory=_new_id)
    creado_en: datetime = field(default_factory=datetime.utcnow)


@dataclass
class CorreccionVersionMarco:
    """
    Registro de una corrección sobre una versión de marco ya existente
    (Anexo C.1: "se modifica el registro correspondiente conservando
    constancia del cambio, del responsable y del valor previo"). No afecta
    las evaluaciones ya calculadas, que conservan los valores utilizados en
    su momento (apartado 5.7.4).
    """
    version_marco_id: str
    campo: str
    valor_anterior: str
    valor_nuevo: str
    usuario_id: Optional[str] = None
    id: str = field(default_factory=_new_id)
    creado_en: datetime = field(default_factory=datetime.utcnow)


@dataclass
class AuditEvent:
    entidad: str  # "organizacion" | "evaluacion"
    entidad_id: str
    accion: str  # "crear" | "editar" | "finalizar" | "validar"
    usuario_id: Optional[str]
    detalle: Optional[str] = None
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
    # Opcionales (punto 6 del incremento): no los usa el motor de cálculo.
    justificacion: Optional[str] = None
    evidencia: Optional[str] = None
    observacion: Optional[str] = None


@dataclass
class ObjetivoMejora:
    capacidad_id: str
    nivel_objetivo: int  # 1..5
    # Opcional (punto 6 del incremento): no lo usa el motor de cálculo.
    justificacion: Optional[str] = None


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
    # Detalle de la ponderación (apartado 4.8.1 / Anexo B.9): por cada factor,
    # nivel_regla, nivel_final, dato, regla, parcial, ajustado,
    # justificacion_consultor y peso (ver app/core/weighting.DetalleFactor).
    detalle_pesos: dict = field(default_factory=dict)
    # Explicación general de la ponderación, redactada por el componente de
    # IA a partir de los valores ya calculados (5.9.1): la IA no interviene
    # en la determinación de los pesos, solo en su redacción.
    explicacion_pesos: str = ""


@dataclass
class Evaluacion:
    organizacion_id: str
    id: str = field(default_factory=_new_id)
    # Número secuencial de la evaluación dentro de su organización (1, 2, 3…),
    # asignado al crearla (ver SQLStore.crear_evaluacion). Es lo que se
    # muestra al usuario; el id sigue existiendo para la API y las URLs.
    numero: int = 0
    estado: EstadoEvaluacion = EstadoEvaluacion.REGISTRO_INFORMACION
    respuestas: list[RespuestaRelevamiento] = field(default_factory=list)
    objetivos: list[ObjetivoMejora] = field(default_factory=list)
    resultado: Optional[ResultadoConsolidado] = None
    observaciones_validacion: Optional[str] = None
    # Ajustes del consultor al nivel de un factor de adecuación (Anexo B.9):
    # {factor: {"nivel": int, "justificacion": str, "ajustado_por": str|None,
    # "ajustado_en": str}}. Se conservan entre reprocesamientos y conviven
    # junto al nivel de regla original (ver resultado.detalle_pesos).
    ajustes_pesos: dict = field(default_factory=dict)
    # Pesos y detalle calculados en el paso rápido de ponderación, previo a
    # la evaluación final con IA (ver app/core/orchestrator.calcular_ponderacion
    # y EstadoEvaluacion.PONDERACION_PENDIENTE). Formato igual a
    # ResultadoConsolidado.detalle_pesos.
    pesos_pendientes: dict = field(default_factory=dict)
    detalle_pesos_pendiente: dict = field(default_factory=dict)
    # Copia del contexto organizacional al momento de iniciar la evaluación
    # (5.7.4 / punto 4 del incremento): una edición posterior de la
    # organización no altera evaluaciones ya iniciadas o finalizadas.
    contexto: dict = field(default_factory=dict)
    creado_en: datetime = field(default_factory=datetime.utcnow)
    creado_por: Optional[str] = None  # Usuario.id
    actualizado_en: Optional[datetime] = None
    actualizado_por: Optional[str] = None
    procesado_en: Optional[datetime] = None
    validado_en: Optional[datetime] = None

    @property
    def estado_label(self) -> str:
        return ESTADO_EVALUACION_LABEL[self.estado.value]

    def progreso_pct(self, total_capacidades: int) -> int:
        """
        % de avance sobre los campos obligatorios del instrumento activo
        (una respuesta Y un objetivo por capacidad), no sobre campos
        opcionales como observaciones o justificaciones.
        """
        if total_capacidades == 0:
            return 0
        capacidades_respondidas = {r.capacidad_id for r in self.respuestas}
        capacidades_con_objetivo = {o.capacidad_id for o in self.objetivos}
        completas = capacidades_respondidas & capacidades_con_objetivo
        return round(100 * len(completas) / total_capacidades)
