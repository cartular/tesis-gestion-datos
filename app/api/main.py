"""
API del prototipo (Starlette + pydantic para validación de entrada).

Se usa Starlette directamente en lugar de FastAPI por una restricción de red
del entorno de desarrollo en el que se generó este prototipo (sin acceso a
PyPI); ambos son ASGI y el comportamiento HTTP es equivalente. FastAPI puede
reincorporarse sin cambios de diseño si se prefiere su capa de generación
automática de documentación OpenAPI (basta con envolver estas mismas
funciones de dominio en rutas @app.post/@app.get de FastAPI).

Las rutas siguen la secuencia de interacción definida en 5.5:

  Seleccionar/crear organización -> Crear evaluación (registra información y
  objetivos, dispara el procesamiento autónomo) -> Consultar resultado
  consolidado -> Validar (aprobar / observar / rechazar) -> Generar informe.
"""
from __future__ import annotations

import json

from pydantic import BaseModel, Field, ValidationError
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

from app.api.serializers import evaluacion_a_dict, organizacion_a_dict
from app.api.store import store
from app.core.llm import build_llm_client
from app.core.models import (
    Evaluacion,
    EstadoEvaluacion,
    ObjetivoMejora,
    Organizacion,
    RespuestaRelevamiento,
)
from app.core.orchestrator import procesar_evaluacion, validar_evaluacion
from app.data.capacidades import CAPACIDADES
from app.data.frameworks import MARCOS

_llm_client = build_llm_client()


# ---------------------------------------------------------------------------
# Esquemas de entrada (validación, RF-01/RF-04/RF-05)
# ---------------------------------------------------------------------------

class OrganizacionIn(BaseModel):
    nombre: str = Field(min_length=1)
    sector: str
    tamano: str  # "pequeña" | "mediana" | "grande"
    nivel_regulacion: str  # "bajo" | "medio" | "alto"
    entorno_tecnologico: str  # "basico" | "intermedio" | "avanzado"
    prioridades_estrategicas: list[str] = []


class RespuestaIn(BaseModel):
    capacidad_id: str
    nivel_actual: int = Field(ge=1, le=5)


class ObjetivoIn(BaseModel):
    capacidad_id: str
    nivel_objetivo: int = Field(ge=1, le=5)


class EvaluacionIn(BaseModel):
    organizacion_id: str
    respuestas: list[RespuestaIn]
    objetivos: list[ObjetivoIn]


class ValidacionIn(BaseModel):
    decision: str  # "aprobar" | "observar" | "rechazar"
    observaciones: str | None = None


async def _body(request: Request, modelo):
    try:
        data = await request.json()
        return modelo(**data), None
    except (json.JSONDecodeError, ValidationError) as exc:
        return None, JSONResponse({"error": str(exc)}, status_code=422)


# ---------------------------------------------------------------------------
# Catálogos (RF-03, consulta transversal de marcos y capacidades)
# ---------------------------------------------------------------------------

async def listar_capacidades(request: Request):
    return JSONResponse(
        [{"id": c.id, "nombre": c.nombre, "dominio": c.dominio} for c in CAPACIDADES]
    )


async def listar_marcos(request: Request):
    return JSONResponse(
        [
            {
                "id": m.id,
                "nombre": m.nombre,
                "tipo": m.tipo,
                "descripcion_breve": m.descripcion_breve,
                "version_vigente": m.version_vigente().version,
            }
            for m in MARCOS
        ]
    )


# ---------------------------------------------------------------------------
# Organizaciones (RF-01)
# ---------------------------------------------------------------------------

async def crear_organizacion(request: Request):
    body, error = await _body(request, OrganizacionIn)
    if error:
        return error
    org = Organizacion(**body.model_dump())
    store.crear_organizacion(org)
    return JSONResponse(organizacion_a_dict(org), status_code=201)


async def listar_organizaciones(request: Request):
    return JSONResponse([organizacion_a_dict(o) for o in store.listar_organizaciones()])


async def obtener_organizacion(request: Request):
    org = store.obtener_organizacion(request.path_params["org_id"])
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)
    return JSONResponse(organizacion_a_dict(org))


# ---------------------------------------------------------------------------
# Evaluaciones (RF-02, RF-04 a RF-15): registrar -> procesar autónomo
# ---------------------------------------------------------------------------

async def crear_evaluacion(request: Request):
    body, error = await _body(request, EvaluacionIn)
    if error:
        return error

    org = store.obtener_organizacion(body.organizacion_id)
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    ev = Evaluacion(
        organizacion_id=org.id,
        respuestas=[RespuestaRelevamiento(**r.model_dump()) for r in body.respuestas],
        objetivos=[ObjetivoMejora(**o.model_dump()) for o in body.objetivos],
    )
    store.crear_evaluacion(ev)

    # Procesamiento autónomo e ininterrumpido (5.5): no requiere un segundo
    # llamado ni confirmaciones intermedias del consultor.
    ev = procesar_evaluacion(ev, org, _llm_client)

    return JSONResponse(evaluacion_a_dict(ev), status_code=201)


async def listar_evaluaciones(request: Request):
    organizacion_id = request.query_params.get("organizacion_id")
    return JSONResponse(
        [evaluacion_a_dict(e) for e in store.listar_evaluaciones(organizacion_id)]
    )


async def obtener_evaluacion(request: Request):
    ev = store.obtener_evaluacion(request.path_params["ev_id"])
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    return JSONResponse(evaluacion_a_dict(ev))


async def validar_evaluacion_endpoint(request: Request):
    ev = store.obtener_evaluacion(request.path_params["ev_id"])
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)

    body, error = await _body(request, ValidacionIn)
    if error:
        return error

    try:
        ev = validar_evaluacion(ev, body.decision, body.observaciones)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=409)

    return JSONResponse(evaluacion_a_dict(ev))


async def generar_informe(request: Request):
    """RF-16: informe disponible únicamente sobre una evaluación aprobada."""
    ev = store.obtener_evaluacion(request.path_params["ev_id"])
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado != EstadoEvaluacion.APROBADO:
        return JSONResponse(
            {"error": "el informe solo puede generarse sobre una evaluación aprobada"},
            status_code=409,
        )
    org = store.obtener_organizacion(ev.organizacion_id)
    return JSONResponse(
        {
            "organizacion": organizacion_a_dict(org),
            "evaluacion": evaluacion_a_dict(ev),
        }
    )


async def healthcheck(request: Request):
    return JSONResponse({"status": "ok"})


routes = [
    Route("/health", healthcheck),
    Route("/capacidades", listar_capacidades),
    Route("/marcos", listar_marcos),
    Route("/organizaciones", crear_organizacion, methods=["POST"]),
    Route("/organizaciones", listar_organizaciones, methods=["GET"]),
    Route("/organizaciones/{org_id}", obtener_organizacion, methods=["GET"]),
    Route("/evaluaciones", crear_evaluacion, methods=["POST"]),
    Route("/evaluaciones", listar_evaluaciones, methods=["GET"]),
    Route("/evaluaciones/{ev_id}", obtener_evaluacion, methods=["GET"]),
    Route("/evaluaciones/{ev_id}/validar", validar_evaluacion_endpoint, methods=["POST"]),
    Route("/evaluaciones/{ev_id}/informe", generar_informe, methods=["GET"]),
]

app = Starlette(debug=False, routes=routes)
