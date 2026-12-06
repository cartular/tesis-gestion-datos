"""
Seed idempotente (incremento: usuario de demostración; incremento 2: caso de
ejemplo completo).

Se ejecuta al iniciar la API (app/api/main.py, evento de startup). No
recrea ni sobrescribe nada si el usuario/la organización demo ya existen: es
seguro correrlo en cada arranque.
"""
import os

from app.core.auth import hash_password
from app.core.llm import build_llm_client
from app.core.models import (
    EstadoEvaluacion,
    Evaluacion,
    ObjetivoMejora,
    Organizacion,
    PrioridadEstrategica,
    RespuestaRelevamiento,
    RolUsuario,
    Usuario,
)
from app.core.orchestrator import procesar_evaluacion
from app.db.repository import store

DEMO_EMAIL = "demo@sistema.local"
DEMO_PASSWORD = "Demo123!"  # solo entorno de desarrollo/demo, ver ui/streamlit_app.py

# Mismo caso de ejecución completa descripto en el apartado 6.5.5 de la tesis
# ("una organización mediana de servicios financieros, con nivel de
# regulación alto, entorno tecnológico intermedio y prioridades orientadas a
# la gobernanza, el cumplimiento normativo y la calidad de datos"), para que
# el entorno desplegado muestre, desde el primer arranque, un caso
# trazable punto por punto a la tesis (Tabla 35) en vez de empezar vacío.
ORGANIZACION_DEMO_NOMBRE = "Entidad Financiera de Ejemplo"

# Brechas del caso de la tesis: "nueve capacidades con brecha activa sobre
# las diez evaluadas. La mayor fue gobierno de datos, con tres niveles de
# diferencia; le siguieron, con dos niveles, calidad de datos, roles y
# responsabilidades, riesgos y cumplimiento, y madurez de la gestión." Las
# cuatro capacidades restantes no se detallan en el texto; se completan acá
# con una brecha menor (1) y una sin brecha, para sumar exactamente 9/10.
_RELEVAMIENTO_DEMO = {
    "gobierno_datos": (1, 4),           # brecha 3
    "calidad_datos": (2, 4),            # brecha 2
    "roles_responsabilidades": (2, 4),  # brecha 2
    "riesgo_cumplimiento": (2, 4),      # brecha 2
    "madurez_mejora": (2, 4),           # brecha 2
    "seguridad_informacion": (3, 4),    # brecha 1
    "procesos_datos": (3, 4),           # brecha 1
    "arquitectura_datos": (3, 4),       # brecha 1
    "metadatos_maestros": (3, 4),       # brecha 1
    "analitica_bi": (3, 3),             # sin brecha
}


def seed_usuario_demo() -> None:
    # En producción (Fly u otro despliegue real) conviene desactivar esto:
    # el email y la contraseña de este usuario quedan fijos en el código
    # fuente, así que cualquiera con acceso al repo los conoce. Seteá la
    # variable de entorno DISABLE_DEMO_SEED=true ahí (nunca en local, donde
    # no molesta y sirve para entrar sin crear un usuario a mano).
    if os.environ.get("DISABLE_DEMO_SEED", "").lower() in ("1", "true", "yes"):
        return
    if store.obtener_usuario_por_email(DEMO_EMAIL) is not None:
        return
    store.crear_usuario(
        Usuario(
            email=DEMO_EMAIL,
            nombre="Consultor de demostración",
            password_hash=hash_password(DEMO_PASSWORD),
            # Administrador para poder mostrar, en el mismo entorno de demo,
            # la gestión de usuarios y roles (único usuario disponible al
            # arrancar de cero).
            rol=RolUsuario.ADMIN,
            activo=True,
        )
    )


def seed_catalogo_marcos() -> None:
    """Siembra la base de conocimiento de marcos (5.7.2) desde los datos
    semilla de app/data/frameworks.py, una sola vez (idempotente)."""
    store.sembrar_catalogo_marcos_si_vacio()


def seed_organizacion_demo() -> None:
    """
    Carga, una sola vez, el caso de ejecución completa del apartado 6.5.5 —
    organización + relevamiento + evaluación ya procesada, en estado
    "pendiente_validacion" para poder mostrar en vivo tanto el resultado
    consolidado como el ajuste de un nivel de factor (Anexo B.9) antes de
    aprobarla. No se ejecuta de nuevo si ya existe (idempotente).
    """
    existentes, _total = store.listar_organizaciones(busqueda=ORGANIZACION_DEMO_NOMBRE, pagina=1, tamano_pagina=1)
    if existentes:
        return

    demo_user = store.obtener_usuario_por_email(DEMO_EMAIL)

    org = Organizacion(
        nombre=ORGANIZACION_DEMO_NOMBRE,
        sector="servicios financieros",
        tamano="mediana",
        nivel_regulacion="alto",
        entorno_tecnologico="intermedio",
        pais="Argentina",
        localidad="Buenos Aires",
        codigo_postal="C1000",
        telefono="+54 11 4000-0000",
        email="contacto@entidad-ejemplo.local",
        entorno_tecnologico_nivel=3,
        entorno_tecnologico_descripcion=(
            "Sistemas principales identificados y procedimientos definidos, con algunas "
            "integraciones estables."
        ),
        cantidad_personas=120,
        categoria_tamano="mediana",
        prioridades_estrategicas=["fortalecer la gobernanza", "asegurar el cumplimiento normativo", "mejorar la calidad de los datos"],
        prioridades=[
            PrioridadEstrategica(texto="fortalecer la gobernanza", orden=1),
            PrioridadEstrategica(texto="asegurar el cumplimiento normativo", orden=2),
            PrioridadEstrategica(texto="mejorar la calidad de los datos", orden=3),
        ],
        # Relevamiento para la ponderación de factores (Anexo B.9): valores
        # elegidos para reproducir los niveles de importancia del caso de la
        # tesis (funcional=3, organizacional=2, técnica=2, normativa=3,
        # viabilidad=3; Σ=13, igual que en la Tabla 35).
        cantidad_sedes=2,
        opera_en_mas_de_un_pais=False,
        cantidad_sistemas_criticos=6,
        intercambios_automatizados=True,
        conviven_sistemas_heredados_y_nube=False,
        organismo_control_audita=True,   # p. ej. BCRA, consistente con "nivel de regulación alto"
        certificacion_exigida=False,
        trata_datos_sensibles=True,
        personal_gestion_datos=0,        # "sin personal asignado" -> viabilidad = nivel 3
        presupuesto_asignado=False,
        creado_por=demo_user.id if demo_user else None,
    )
    org = store.crear_organizacion(org)

    respuestas = [
        RespuestaRelevamiento(capacidad_id=cap_id, nivel_actual=actual)
        for cap_id, (actual, _objetivo) in _RELEVAMIENTO_DEMO.items()
    ]
    objetivos = [
        ObjetivoMejora(capacidad_id=cap_id, nivel_objetivo=objetivo)
        for cap_id, (_actual, objetivo) in _RELEVAMIENTO_DEMO.items()
    ]

    ev = store.crear_evaluacion(Evaluacion(organizacion_id=org.id, creado_por=demo_user.id if demo_user else None))
    ev = store.guardar_respuestas_parciales(ev.id, respuestas, objetivos, demo_user.id if demo_user else None)

    ev = procesar_evaluacion(ev, org, build_llm_client())
    ev.actualizado_por = demo_user.id if demo_user else None
    store.guardar_resultado_evaluacion(ev)


def entorno_es_demo() -> bool:
    """Las credenciales demo solo se muestran como ayuda fuera de producción."""
    return os.environ.get("APP_ENV", "development") != "production"
