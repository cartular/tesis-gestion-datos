"""
Generación del roadmap (apartado 4.9 / componente "mixto" de la Tabla 42).

Organiza las brechas priorizadas en una secuencia de acciones, agrupadas en
fases según la magnitud de la brecha (a mayor brecha, mayor prioridad y fase
más temprana) y vinculadas al marco recomendado que ofrece mayor cobertura
para cada capacidad. El ordenamiento y la fase son determinísticos; la
descripción de cada acción se redacta con el componente de IA (5.9.3, fila
"Roadmap").
"""
from __future__ import annotations

from app.core.gaps import prioridad_brecha
from app.core.llm import LLMClient
from app.core.models import AccionRoadmap, Brecha, Recomendacion, Roadmap
from app.data.capacidades import CAPACIDADES_POR_ID
from app.data.frameworks import MATRIZ_COBERTURA, MARCOS_POR_ID


def _marco_de_referencia(capacidad_id: str, marcos_recomendados: list[str]) -> str:
    """Entre los marcos recomendados, el que mejor cubre esta capacidad."""
    cobertura = MATRIZ_COBERTURA.get(capacidad_id, {})
    mejor = None
    mejor_valor = -1
    for marco_id in marcos_recomendados:
        nivel = cobertura.get(marco_id)
        if nivel and nivel.valor_numerico > mejor_valor:
            mejor = marco_id
            mejor_valor = nivel.valor_numerico
    return mejor or (marcos_recomendados[0] if marcos_recomendados else "")


def _fase_desde_prioridad(prioridad: str) -> int:
    return {"alta": 1, "media": 2, "baja": 3}[prioridad]


def generar_roadmap(
    brechas_prioritarias: list[Brecha], recomendacion: Recomendacion, llm_client: LLMClient
) -> Roadmap:
    acciones = []
    # Orden: mayor brecha primero (mayor prioridad -> fase más temprana)
    ordenadas = sorted(brechas_prioritarias, key=lambda b: b.valor, reverse=True)

    for idx, brecha in enumerate(ordenadas, start=1):
        capacidad = CAPACIDADES_POR_ID.get(brecha.capacidad_id)
        prioridad = prioridad_brecha(brecha)
        marco_ref_id = _marco_de_referencia(brecha.capacidad_id, recomendacion.marcos_recomendados)
        marco_ref_nombre = MARCOS_POR_ID[marco_ref_id].nombre if marco_ref_id in MARCOS_POR_ID else marco_ref_id

        nombre_capacidad = capacidad.nombre if capacidad else brecha.capacidad_id
        prompt = (
            f"La capacidad '{nombre_capacidad}' tiene una brecha de nivel {brecha.estado_actual} "
            f"a {brecha.estado_objetivo} y se va a fortalecer tomando como referencia las "
            f"prácticas de {marco_ref_nombre}. Redactá en español, en 3 a 5 oraciones, qué implica "
            "concretamente esa mejora: qué se define, qué se implementa o qué se empieza a medir, "
            f"en términos prácticos y específicos de {marco_ref_nombre} (no una frase genérica "
            "de título como 'fortalecer la capacidad X')."
        )
        descripcion = llm_client.generar_texto(prompt, {"capacidad": nombre_capacidad})

        acciones.append(
            AccionRoadmap(
                id=f"accion_{idx:02d}",
                titulo=f"Fortalecer {nombre_capacidad}",
                descripcion=descripcion,
                capacidad_id=brecha.capacidad_id,
                brecha=brecha.valor,
                marco_referencia=marco_ref_nombre,
                prioridad=prioridad,
                fase=_fase_desde_prioridad(prioridad),
            )
        )

    return Roadmap(acciones=acciones)
