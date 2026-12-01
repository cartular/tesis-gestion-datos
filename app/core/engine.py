"""
Motor de recomendación (apartado 4.8 / 5.8).

NAm = ∑ (Pᵢ × Vmi), i = 1 … n        (4.8.2)
|NAa − NAb| < ε                       (4.8.3, umbral de proximidad)

Este módulo es intencionalmente determinístico: recibe las valoraciones y
ponderaciones ya determinadas (por regla o por el componente de IA) y aplica
exclusivamente el cálculo definido en el Capítulo IV. No invoca al LLM.
"""
from __future__ import annotations

from app.core.adequacy import valorar_todos_los_factores
from app.core.gaps import capacidades_requeridas
from app.core.llm import LLMClient
from app.core.models import (
    Brecha,
    Marco,
    NivelCobertura,
    Organizacion,
    Recomendacion,
    ResultadoAdecuacion,
)
from app.core.configuracion import umbrales_por_defecto
from app.core.weighting import calcular_pesos
from app.data.frameworks import MARCOS, MATRIZ_COBERTURA

# δ (4.8.3): valor por defecto del catálogo de umbrales configurables (ver
# app/core/configuracion.py). El valor efectivamente vigente puede haber
# sido editado por un administrador; quien orquesta el procesamiento
# (app/core/orchestrator.py) se lo pasa explícitamente a construir_recomendacion.
UMBRAL_PROXIMIDAD = umbrales_por_defecto()["umbral_proximidad"]

FACTOR_LABELS = {
    "funcional": "Funcional",
    "organizacional": "Organizacional",
    "tecnica": "Técnica",
    "normativa": "Normativa",
    "viabilidad": "Viabilidad",
}


def calcular_nivel_adecuacion(valoraciones, pesos: dict[str, float]) -> float:
    """NAm = ∑ (Pᵢ × Vmi)."""
    return round(
        sum(pesos[v.factor] * v.nivel.valor_numerico for v in valoraciones),
        4,
    )


def evaluar_marcos(
    brechas: list[Brecha],
    organizacion: Organizacion,
    llm_client: LLMClient,
    pesos: dict[str, float],
    marcos: list[Marco] | None = None,
    matriz_cobertura: dict | None = None,
) -> list[ResultadoAdecuacion]:
    """
    `pesos` ya viene determinado por app.core.weighting.calcular_pesos (4.8.1 /
    Anexo B.9): este motor no decide la ponderación, solo la aplica.

    `marcos` y `matriz_cobertura` son la base de conocimiento vigente
    (apartado 5.7.2 / Anexo C.1); si no se pasan, se usan los datos semilla
    de app/data/frameworks.py. Un marco sin ninguna versión "vigente" se
    excluye del ranking (no interrumpe la evaluación de los demás).
    """
    marcos = marcos if marcos is not None else MARCOS
    matriz_cobertura = matriz_cobertura if matriz_cobertura is not None else MATRIZ_COBERTURA
    brechas_prioritarias = capacidades_requeridas(brechas)

    resultados = []
    for marco in marcos:
        vigentes = [v for v in marco.versiones if v.estado == "vigente"]
        if not vigentes:
            continue
        version = vigentes[0]
        valoraciones = valorar_todos_los_factores(
            version, marco.id, marco.nombre, brechas_prioritarias, organizacion, llm_client, matriz_cobertura
        )
        nivel_adecuacion = calcular_nivel_adecuacion(valoraciones, pesos)

        cobertura = {
            b.capacidad_id: matriz_cobertura.get(b.capacidad_id, {}).get(marco.id, NivelCobertura.NO_CONTEMPLADO)
            for b in brechas_prioritarias
        }

        resultados.append(
            ResultadoAdecuacion(
                version_marco_id=version.id,
                marco_id=marco.id,
                marco_nombre=marco.nombre,
                valoraciones=valoraciones,
                pesos=pesos,
                nivel_adecuacion=nivel_adecuacion,
                cobertura_capacidades_prioritarias=cobertura,
            )
        )

    resultados.sort(key=lambda r: r.nivel_adecuacion, reverse=True)
    return resultados


def detectar_proximidad(ranking: list[ResultadoAdecuacion], umbral: float = UMBRAL_PROXIMIDAD) -> bool:
    """|NAa − NAb| < ε entre el primero y el segundo puesto (4.8.3)."""
    if len(ranking) < 2:
        return False
    return abs(ranking[0].nivel_adecuacion - ranking[1].nivel_adecuacion) < umbral


def construir_recomendacion(
    ranking: list[ResultadoAdecuacion],
    llm_client: LLMClient,
    organizacion: Organizacion,
    umbral_proximidad: float = UMBRAL_PROXIMIDAD,
) -> Recomendacion:
    """
    Selección individual o combinada (4.8.4): si hay proximidad entre los
    primeros puestos, o si sus fortalezas por factor son complementarias, se
    recomienda una combinación; en caso contrario, el marco mejor posicionado.
    """
    if not ranking:
        return Recomendacion(tipo="individual", marcos_recomendados=[], justificacion="Sin marcos evaluados.", proximidad_detectada=False)

    proximidad = detectar_proximidad(ranking, umbral=umbral_proximidad)

    if proximidad:
        top = ranking[:2]
        marcos_rec = [r.marco_id for r in top]
        prompt = (
            f"Los marcos {top[0].marco_nombre} (NA={top[0].nivel_adecuacion}) y "
            f"{top[1].marco_nombre} (NA={top[1].nivel_adecuacion}) obtuvieron niveles de "
            "adecuación próximos entre sí. Redactá en español, en 3 a 5 oraciones breves, "
            "la justificación de una recomendación combinada, explicando qué necesidad "
            "atiende cada marco y el aporte esperado de su aplicación conjunta."
        )
    else:
        top = ranking[0]
        marcos_rec = [top.marco_id]
        prompt = (
            f"El marco {top.marco_nombre} obtuvo el mayor nivel de adecuación "
            f"(NA={top.nivel_adecuacion}) frente al resto de las alternativas evaluadas. "
            "Redactá en español, en 3 a 5 oraciones breves, la justificación de "
            "recomendarlo de forma individual, mencionando sus principales fortalezas "
            "frente al contexto de la organización."
        )

    justificacion = llm_client.generar_texto(prompt, {"organizacion": organizacion.nombre})

    return Recomendacion(
        tipo="combinada" if proximidad else "individual",
        marcos_recomendados=marcos_rec,
        justificacion=justificacion,
        proximidad_detectada=proximidad,
    )
