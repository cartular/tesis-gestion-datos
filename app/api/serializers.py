"""Conversión de entidades de dominio (dataclasses) a diccionarios JSON-serializables."""
from app.core.models import (
    ENTORNO_TECNOLOGICO_LABELS,
    Documento,
    Evaluacion,
    Organizacion,
    ResultadoConsolidado,
    Usuario,
)
from app.db.repository import CAMPOS_RELEVAMIENTO_PONDERACION


def documento_a_dict(doc: Documento) -> dict:
    return {
        "id": doc.id,
        "organizacion_id": doc.organizacion_id,
        "nombre_original": doc.nombre_original,
        "tipo_mime": doc.tipo_mime,
        "tamano_bytes": doc.tamano_bytes,
        "creado_en": doc.creado_en.isoformat(),
        "creado_por": doc.creado_por,
    }


def organizacion_a_dict(org: Organizacion, evaluaciones_count: int = 0, ultima_evaluacion: str | None = None) -> dict:
    return {
        "id": org.id,
        "nombre": org.nombre,
        "sector": org.sector,
        # Compatibilidad: campos que ya consumía el motor / la UI anterior.
        "tamano": org.tamano,
        "entorno_tecnologico": org.entorno_tecnologico,
        "nivel_regulacion": org.nivel_regulacion,
        "prioridades_estrategicas": org.prioridades_estrategicas,
        # Campos nuevos del incremento.
        "telefono": org.telefono,
        "email": org.email,
        "pais": org.pais,
        "localidad": org.localidad,
        "codigo_postal": org.codigo_postal,
        "entorno_tecnologico_nivel": org.entorno_tecnologico_nivel,
        "entorno_tecnologico_label": ENTORNO_TECNOLOGICO_LABELS[org.entorno_tecnologico_nivel],
        "entorno_tecnologico_descripcion": org.entorno_tecnologico_descripcion,
        "cantidad_personas": org.cantidad_personas,
        "categoria_tamano": org.categoria_tamano,
        # Relevamiento para la ponderación de factores de adecuación (Anexo B.9).
        **{campo: getattr(org, campo) for campo in CAMPOS_RELEVAMIENTO_PONDERACION},
        "prioridades": [
            {"id": p.id, "texto": p.texto, "orden": p.orden, "descripcion": p.descripcion, "horizonte": p.horizonte}
            for p in sorted(org.prioridades, key=lambda p: p.orden)
        ],
        "creado_en": org.creado_en.isoformat(),
        "creado_por": org.creado_por,
        "actualizado_en": org.actualizado_en.isoformat() if org.actualizado_en else None,
        "actualizado_por": org.actualizado_por,
        "evaluaciones_count": evaluaciones_count,
        "ultima_evaluacion": ultima_evaluacion,
    }


def version_marco_a_dict(version, cobertura: dict[str, str] | None = None) -> dict:
    d = {
        "id": version.id,
        "marco_id": version.marco_id,
        "version": version.version,
        "estado": version.estado,
        "perfil_adopcion": {
            "complejidad_adopcion": version.perfil_adopcion.complejidad_adopcion,
            "dependencia_tecnologica": version.perfil_adopcion.dependencia_tecnologica,
            "foco_normativo": version.perfil_adopcion.foco_normativo,
            "esfuerzo_recursos": version.perfil_adopcion.esfuerzo_recursos,
            "permite_certificacion": version.perfil_adopcion.permite_certificacion,
            "aplicable_pyme": version.perfil_adopcion.aplicable_pyme,
        },
        "fuentes": version.fuentes,
    }
    if cobertura is not None:
        d["cobertura"] = cobertura
    return d


def usuario_a_dict(usuario: Usuario) -> dict:
    return {
        "id": usuario.id,
        "email": usuario.email,
        "nombre": usuario.nombre,
        "rol": usuario.rol.value if hasattr(usuario.rol, "value") else usuario.rol,
        "activo": usuario.activo,
        "creado_en": usuario.creado_en.isoformat(),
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
        "detalle_pesos": resultado.detalle_pesos,
        "explicacion_pesos": resultado.explicacion_pesos,
    }


def evaluacion_a_dict(ev: Evaluacion, total_capacidades: int = 0) -> dict:
    return {
        "id": ev.id,
        "organizacion_id": ev.organizacion_id,
        "numero": ev.numero,
        "estado": ev.estado.value,
        "estado_label": ev.estado_label,
        "progreso_pct": ev.progreso_pct(total_capacidades) if total_capacidades else None,
        "respuestas": [
            {
                "capacidad_id": r.capacidad_id,
                "nivel_actual": r.nivel_actual,
                "justificacion": r.justificacion,
                "evidencia": r.evidencia,
                "observacion": r.observacion,
            }
            for r in ev.respuestas
        ],
        "objetivos": [
            {"capacidad_id": o.capacidad_id, "nivel_objetivo": o.nivel_objetivo, "justificacion": o.justificacion}
            for o in ev.objetivos
        ],
        "resultado": resultado_a_dict(ev.resultado) if ev.resultado else None,
        "observaciones_validacion": ev.observaciones_validacion,
        "ajustes_pesos": ev.ajustes_pesos,
        "pesos_pendientes": ev.pesos_pendientes or None,
        "detalle_pesos_pendiente": ev.detalle_pesos_pendiente or None,
        "contexto": ev.contexto,
        "creado_en": ev.creado_en.isoformat(),
        "creado_por": ev.creado_por,
        "actualizado_en": ev.actualizado_en.isoformat() if ev.actualizado_en else None,
        "actualizado_por": ev.actualizado_por,
        "procesado_en": ev.procesado_en.isoformat() if ev.procesado_en else None,
        "validado_en": ev.validado_en.isoformat() if ev.validado_en else None,
    }
