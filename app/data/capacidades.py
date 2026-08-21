"""
Catálogo de capacidades organizacionales (taxonomía normalizada, apartado 4.1).

Se utiliza un conjunto acotado de diez capacidades —una por cada gran dominio
identificado en la caracterización de los marcos (Cap. IV)— para mantener el
prototipo manejable sin perder representatividad de las seis alternativas
analizadas en la tesis.
"""
from app.core.models import Capacidad

CAPACIDADES: list[Capacidad] = [
    Capacidad(id="gobierno_datos", nombre="Gobierno de datos", dominio="gobernanza"),
    Capacidad(id="calidad_datos", nombre="Gestión de la calidad de datos", dominio="calidad"),
    Capacidad(
        id="roles_responsabilidades",
        nombre="Gestión organizacional del dato (roles y responsabilidades)",
        dominio="organizacional",
    ),
    Capacidad(
        id="seguridad_informacion",
        nombre="Seguridad y protección de la información",
        dominio="seguridad",
    ),
    Capacidad(
        id="procesos_datos",
        nombre="Gestión y estandarización de procesos de datos",
        dominio="procesos",
    ),
    Capacidad(
        id="arquitectura_datos",
        nombre="Arquitectura e integración de datos",
        dominio="arquitectura",
    ),
    Capacidad(
        id="metadatos_maestros",
        nombre="Gestión de metadatos y datos maestros",
        dominio="metadatos",
    ),
    Capacidad(
        id="analitica_bi",
        nombre="Analítica e inteligencia de negocio",
        dominio="analitica",
    ),
    Capacidad(
        id="riesgo_cumplimiento",
        nombre="Gestión de riesgos y cumplimiento normativo",
        dominio="riesgo_cumplimiento",
    ),
    Capacidad(
        id="madurez_mejora",
        nombre="Madurez y mejora continua de la gestión de datos",
        dominio="madurez",
    ),
]

CAPACIDADES_POR_ID = {c.id: c for c in CAPACIDADES}
