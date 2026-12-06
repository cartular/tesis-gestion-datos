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

from dataclasses import asdict

from app.core.configuracion import umbrales_por_defecto
from app.core.engine import FACTOR_LABELS, construir_recomendacion, evaluar_marcos
from app.core.gaps import calcular_brechas, capacidades_requeridas
from app.core.llm import LLMClient, build_llm_client
from app.core.models import (
    Evaluacion,
    EstadoEvaluacion,
    FACTORES_ADECUACION,
    Organizacion,
    ResultadoConsolidado,
)
from app.core.roadmap import generar_roadmap
from app.core.weighting import calcular_pesos, pesos_a_porcentajes_enteros
from datetime import datetime


def calcular_ponderacion(
    evaluacion: Evaluacion,
    organizacion: Organizacion,
    umbrales: dict[str, float] | None = None,
) -> Evaluacion:
    """
    Primer paso, rápido y sin componente de IA: calcula las brechas y, a
    partir de ellas, los pesos de los factores de adecuación (apartado
    4.8.1). Deja la evaluación en estado PONDERACION_PENDIENTE para que el
    consultor la revise o ajuste (mismo mecanismo que un reajuste posterior:
    evaluacion.ajustes_pesos) antes de disparar la evaluación final
    (procesar_evaluacion), que es la que hace las llamadas costosas al
    componente de IA y por eso puede tardar varios minutos.
    """
    umbrales = umbrales if umbrales is not None else umbrales_por_defecto()
    brechas = calcular_brechas(evaluacion.respuestas, evaluacion.objetivos)
    pesos, detalle = calcular_pesos(brechas, organizacion, evaluacion.ajustes_pesos or None, umbrales)
    evaluacion.pesos_pendientes = pesos
    evaluacion.detalle_pesos_pendiente = {f: asdict(d) for f, d in detalle.items()}
    evaluacion.estado = EstadoEvaluacion.PONDERACION_PENDIENTE
    # Si esto es un reprocesamiento (el consultor observó un resultado previo y
    # volvió a cambiar el diagnóstico), el resultado y la validación anteriores
    # quedan obsoletos: se limpian para que la pantalla no muestre un resultado
    # ya superado mientras se genera uno nuevo.
    evaluacion.resultado = None
    evaluacion.observaciones_validacion = None
    evaluacion.validado_en = None
    return evaluacion


def procesar_evaluacion(
    evaluacion: Evaluacion,
    organizacion: Organizacion,
    llm_client: LLMClient | None = None,
    umbrales: dict[str, float] | None = None,
    marcos=None,
    matriz_cobertura: dict | None = None,
) -> Evaluacion:
    """
    Ejecuta de manera autónoma e ininterrumpida todo el procesamiento
    (RF-06 a RF-14) y deja la evaluación en estado 'pendiente_validacion'
    (RF-15), lista para la única intervención humana prevista por el diseño.

    `umbrales` son los valores vigentes de los parámetros configurables del
    apartado 4.8.3 / Anexo B.9 (ver app/core/configuracion.py). `marcos` y
    `matriz_cobertura` son la base de conocimiento vigente (apartado 5.7.2 /
    Anexo C.1). Quien llama con acceso a la base de datos (app/api/main.py)
    le pasa store.obtener_umbrales_vigentes(), store.obtener_catalogo_marcos()
    y store.obtener_matriz_cobertura(); si no se pasan, se usan los valores
    por defecto (p. ej. en los tests del núcleo de dominio).
    """
    llm_client = llm_client or build_llm_client()
    umbrales = umbrales if umbrales is not None else umbrales_por_defecto()
    evaluacion.estado = EstadoEvaluacion.PROCESANDO

    brechas = calcular_brechas(evaluacion.respuestas, evaluacion.objetivos)
    brechas_prioritarias = capacidades_requeridas(brechas)

    # Ponderación de los factores de adecuación (4.8.1 / Anexo B.9): la regla
    # determina el nivel de cada factor y el consultor puede haberlo ajustado
    # (evaluacion.ajustes_pesos, con justificación obligatoria). El componente
    # de IA no interviene en este cálculo.
    pesos, detalle = calcular_pesos(brechas, organizacion, evaluacion.ajustes_pesos or None, umbrales)

    ranking = evaluar_marcos(brechas, organizacion, llm_client, pesos, marcos, matriz_cobertura)
    recomendacion = construir_recomendacion(ranking, llm_client, organizacion, umbrales["umbral_proximidad"])
    roadmap = generar_roadmap(brechas_prioritarias, recomendacion, llm_client)

    pesos_pct = pesos_a_porcentajes_enteros(pesos)
    resumen_pesos = ", ".join(f"{FACTOR_LABELS[f]} {pesos_pct[f]} %" for f in FACTORES_ADECUACION)
    factores_ajustados = [FACTOR_LABELS[f] for f in FACTORES_ADECUACION if detalle[f].ajustado]
    resumen_ajustados = ", ".join(factores_ajustados) if factores_ajustados else "ninguno"
    prompt_pesos = (
        f"La ponderación de los factores de adecuación para {organizacion.nombre} se determinó "
        "aplicando siempre el mismo procedimiento de tres pasos (nivel neutro, ajuste por regla "
        f"documentada, normalización). Los pesos finales son: {resumen_pesos}. Los factores "
        f"ajustados por el consultor respecto del nivel de regla son: {resumen_ajustados}. "
        "Redactá en español, en 2-3 oraciones breves, una explicación de esta ponderación "
        "para quien va a leer el resultado, sin repetir la lista de pesos tal cual."
    )
    explicacion_pesos = llm_client.generar_texto(prompt_pesos, {"organizacion": organizacion.nombre})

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
        detalle_pesos={f: asdict(d) for f, d in detalle.items()},
        explicacion_pesos=explicacion_pesos,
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
