"""Conversión de entidades de dominio (dataclasses) a diccionarios JSON-serializables."""
from app.core.models import Evaluacion, Organizacion, ResultadoConsolidado


def organizacion_a_dict(org: Organizacion) -> dict:
    return {
        "id": org.id,
        "nombre": org.nombre,
        "sector": org.sector,
        "tamano": org.tamano,
        "nivel_regulacion": org.nivel_regulacion,
        "entorno_tecnologico": org.entorno_tecnologico,
        "prioridades_estrategicas": org.prioridades_estrategicas,
        "creado_en": org.creado_en.isoformat(),
    }


def resultado_a_dict(resultado: ResultadoConsolidado) -> dict:
    return {
        "brechas": [
            {
                "capacidad_id": b.capacidad_id,
                "estado_actual": b.estado_actual,
                "estado_objetivo": b.estado_objetivo,
                "valor": b.valor,
                "requiere_atencion": b.requiere_atencion,
            }
            for b in resultado.brechas
        ],
        "ranking": [
            {
                "marco_id": r.marco_id,
                "marco_nombre": r.marco_nombre,
                "nivel_adecuacion": r.nivel_adecuacion,
                "pesos": r.pesos,
                "valoraciones": [
                    {
                        "factor": v.factor,
                        "nivel": v.nivel.value,
                        "justificacion": v.justificacion,
                        "generado_por": v.generado_por,
                    }
                    for v in r.valoraciones
                ],
                "cobertura_capacidades_prioritarias": {
                    k: v.value for k, v in r.cobertura_capacidades_prioritarias.items()
                },
            }
            for r in resultado.ranking
        ],
        "recomendacion": {
            "tipo": resultado.recomendacion.tipo,
            "marcos_recomendados": resultado.recomendacion.marcos_recomendados,
            "justificacion": resultado.recomendacion.justificacion,
            "proximidad_detectada": resultado.recomendacion.proximidad_detectada,
        },
        "roadmap": {
            "acciones": [
                {
                    "id": a.id,
                    "titulo": a.titulo,
                    "descripcion": a.descripcion,
                    "capacidad_id": a.capacidad_id,
                    "brecha": a.brecha,
                    "marco_referencia": a.marco_referencia,
                    "prioridad": a.prioridad,
                    "fase": a.fase,
                }
                for a in resultado.roadmap.acciones
            ]
        },
        "explicacion_general": resultado.explicacion_general,
    }


def evaluacion_a_dict(ev: Evaluacion) -> dict:
    return {
        "id": ev.id,
        "organizacion_id": ev.organizacion_id,
        "estado": ev.estado.value,
        "respuestas": [
            {"capacidad_id": r.capacidad_id, "nivel_actual": r.nivel_actual} for r in ev.respuestas
        ],
        "objetivos": [
            {"capacidad_id": o.capacidad_id, "nivel_objetivo": o.nivel_objetivo} for o in ev.objetivos
        ],
        "resultado": resultado_a_dict(ev.resultado) if ev.resultado else None,
        "observaciones_validacion": ev.observaciones_validacion,
        "creado_en": ev.creado_en.isoformat(),
        "procesado_en": ev.procesado_en.isoformat() if ev.procesado_en else None,
        "validado_en": ev.validado_en.isoformat() if ev.validado_en else None,
    }
