"""
Orquestador del procesamiento autónomo (apartado 5.5, "Flujo funcional").

Implementa la secuencia:

Registrar información y objetivos -> Procesamiento autónomo (diagnóstico,
brechas, capacidades, adecuación, ranking, recomendación y roadmap) ->
Resultado consolidado pendiente de validación.

Esta función es el único punto que coordina los módulos de dominio; no
contiene lógica de negocio propia más allá del orden de ejecución.
"""
from __future__ import annotations

from app.core.engine import construir_recomendacion, evaluar_marcos
from app.core.gaps import calcular_brechas, capacidades_requeridas
from app.core.llm import LLMClient, build_llm_client
from app.core.models import (
    Evaluacion,
    EstadoEvaluacion,
    Organizacion,
    ResultadoConsolidado,
)
from app.core.roadmap import generar_roadmap
from datetime import datetime


def procesar_evaluacion(
    evaluacion: Evaluacion, organizacion: Organizacion, llm_client: LLMClient | None = None
) -> Evaluacion:
    """
    Ejecuta de manera autónoma e ininterrumpida todo el procesamiento
    (RF-06 a RF-14) y deja la evaluación en estado 'pendiente_validacion'
    (RF-15), lista para la única intervención humana prevista por el diseño.
    """
    llm_client = llm_client or build_llm_client()
    evaluacion.estado = EstadoEvaluacion.PROCESANDO

    brechas = calcular_brechas(evaluacion.respuestas, evaluacion.objetivos)
    brechas_prioritarias = capacidades_requeridas(brechas)

    ranking = evaluar_marcos(brechas, organizacion, llm_client)
    recomendacion = construir_recomendacion(ranking, llm_client, organizacion)
    roadmap = generar_roadmap(brechas_prioritarias, recomendacion, llm_client)

    prompt_resumen = (
        "Redactá en español, en un párrafo breve, un resumen ejecutivo del "
        f"diagnóstico de la organización {organizacion.nombre}: se identificaron "
        f"{len(brechas_prioritarias)} capacidades con brecha activa sobre "
        f"{len(brechas)} evaluadas, y la recomendación resultante es de tipo "
        f"'{recomendacion.tipo}' ({', '.join(recomendacion.marcos_recomendados)})."
    )
    explicacion_general = llm_client.generar_texto(prompt_resumen, {"organizacion": organizacion.nombre})

    evaluacion.resultado = ResultadoConsolidado(
        brechas=brechas,
        ranking=ranking,
        recomendacion=recomendacion,
        roadmap=roadmap,
        explicacion_general=explicacion_general,
    )
    evaluacion.estado = EstadoEvaluacion.PENDIENTE_VALIDACION
    evaluacion.procesado_en = datetime.utcnow()
    return evaluacion


def validar_evaluacion(evaluacion: Evaluacion, decision: str, observaciones: str | None = None) -> Evaluacion:
    """
    Único punto de control humano (RF-15 / 5.3.1): aprobar, observar
    (solicitar reprocesamiento) o rechazar el resultado consolidado.
    """
    if evaluacion.estado != EstadoEvaluacion.PENDIENTE_VALIDACION:
        raise ValueError(
            f"Solo se puede validar una evaluación en estado 'pendiente_validacion' "
            f"(estado actual: {evaluacion.estado.value})."
        )

    if decision == "aprobar":
        evaluacion.estado = EstadoEvaluacion.APROBADO
    elif decision == "observar":
        evaluacion.estado = EstadoEvaluacion.OBSERVADO_REPROCESO
    elif decision == "rechazar":
        evaluacion.estado = EstadoEvaluacion.RECHAZADO
    else:
        raise ValueError("decision debe ser 'aprobar', 'observar' o 'rechazar'")

    evaluacion.observaciones_validacion = observaciones
    evaluacion.validado_en = datetime.utcnow()
    return evaluacion
