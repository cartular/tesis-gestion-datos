"""
API del prototipo (Starlette + pydantic para validación de entrada).

Se usa Starlette directamente en lugar de FastAPI por una restricción de red
del entorno de desarrollo en el que se generó este prototipo (sin acceso a
PyPI); ambos son ASGI y el comportamiento HTTP es equivalente.

Incremento (acceso, menú modular, organizaciones, evaluaciones con
guardado parcial): agrega autenticación por token, búsqueda/alta/edición de
organizaciones con detección de duplicados, y separa la creación de una
evaluación (borrador) del disparo del motor de recomendación, que sigue
siendo exactamente el mismo (app/core/orchestrator.procesar_evaluacion, sin
modificar) y ahora se ejecuta al "finalizar" la evaluación en lugar de al
crearla.
"""
from __future__ import annotations

import json
import os
import re
from contextlib import asynccontextmanager

from dotenv import load_dotenv

load_dotenv()  # lee .env si existe (ANTHROPIC_API_KEY, etc.); no pisa variables ya seteadas en el entorno

from pydantic import BaseModel, Field, ValidationError, field_validator
from pathlib import Path

from starlette.applications import Starlette
from starlette.background import BackgroundTask
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from app.api.serializers import documento_a_dict, evaluacion_a_dict, organizacion_a_dict, usuario_a_dict, version_marco_a_dict
from app.core.auth import crear_token, hash_password, verificar_password, verificar_token
from app.core.llm import build_llm_client, LLMClientConProgreso
from app.core.models import (
    ESTADOS_EVALUACION_ACTIVOS,
    Documento,
    EstadoEvaluacion,
    Evaluacion,
    ObjetivoMejora,
    Organizacion,
    PerfilAdopcionMarco,
    PrioridadEstrategica,
    RespuestaRelevamiento,
    RolUsuario,
    Usuario,
    AuditEvent,
    derivar_categoria_tamano,
    derivar_entorno_legacy,
    derivar_tamano_legacy,
)
from app.core.configuracion import UMBRALES_CATALOGO, validar_valor
from app.core.gaps import calcular_brechas, capacidades_requeridas
from app.core.orchestrator import calcular_ponderacion, procesar_evaluacion, validar_evaluacion
from app.core.pdf_export import generar_pdf_evaluacion
from app.core.weighting import calcular_pesos
from app.data.capacidades import CAPACIDADES
from app.db.repository import CAMPOS_RELEVAMIENTO_PONDERACION, normalizar_texto, store
from app.db.seed import seed_catalogo_marcos, seed_organizacion_demo, seed_usuario_demo
from app.db.storage import eliminar_archivo, guardar_archivo, ruta_de
from datetime import datetime

_llm_client = build_llm_client()
MAX_DOCUMENTO_BYTES = 20 * 1024 * 1024  # 20 MB

TOTAL_CAPACIDADES = len(CAPACIDADES)

# Avance del procesamiento por IA de una evaluación en curso (clave: id de la
# evaluación). Se guarda en memoria, no en la base de datos: es información
# transitoria solo para que la interfaz muestre una barra de progreso
# mientras procesar_evaluacion corre en segundo plano (ver finalizar_evaluacion
# y progreso_evaluacion_ia). Se pierde si el proceso se reinicia, lo cual es
# aceptable porque el procesamiento en sí no depende de este estado.
_progreso_ia: dict[str, dict] = {}


def _contar_llamadas_ia(evaluacion, marcos: list) -> int:
    """
    Cuenta de antemano cuántas llamadas al componente de IA va a hacer
    procesar_evaluacion para esta evaluación, para poder mostrar un
    progreso real (no estimado): 4 por cada marco vigente (todos los
    factores salvo el funcional, que es puramente determinístico), 1 por
    la recomendación, 1 por cada acción del roadmap y 2 más (explicación de
    pesos y resumen general).
    """
    brechas = calcular_brechas(evaluacion.respuestas, evaluacion.objetivos)
    brechas_prioritarias = capacidades_requeridas(brechas)
    marcos_vigentes = sum(1 for m in marcos if any(v.estado == "vigente" for v in m.versiones))
    return marcos_vigentes * 4 + 1 + len(brechas_prioritarias) + 2


def _disparar_procesamiento_en_background(
    ev, org, usuario_id: str, accion: str, umbrales: dict, marcos: list, matriz_cobertura: dict,
    con_contexto: bool = False,
) -> BackgroundTask:
    """
    Arma el BackgroundTask que corre procesar_evaluacion (lento si el
    componente de IA está conectado a un modelo real) después de responder,
    y deja en _progreso_ia el avance para que la interfaz lo consulte
    (progreso_evaluacion_ia). `accion` es la que queda registrada en la
    auditoría ("finalizar" o "ajustar_pesos").
    """
    total = _contar_llamadas_ia(ev, marcos)
    _progreso_ia[ev.id] = {"hecho": 0, "total": total, "terminado": False, "error": None}

    def _avance():
        estado = _progreso_ia.get(ev.id)
        if estado is not None:
            estado["hecho"] += 1

    llm_con_progreso = LLMClientConProgreso(_llm_client, _avance)

    def _procesar():
        try:
            ev_procesada = procesar_evaluacion(ev, org, llm_con_progreso, umbrales, marcos, matriz_cobertura)
            if con_contexto:
                ev_procesada.contexto = organizacion_a_dict(org)
            ev_procesada.actualizado_por = usuario_id
            store.guardar_resultado_evaluacion(ev_procesada)
            store.registrar_auditoria(
                AuditEvent(entidad="evaluacion", entidad_id=ev.id, accion=accion, usuario_id=usuario_id)
            )
        except Exception as exc:  # noqa: BLE001 — se reporta a la UI, no se deja sin registrar
            _progreso_ia[ev.id]["error"] = str(exc)
        finally:
            _progreso_ia[ev.id]["terminado"] = True

    return BackgroundTask(_procesar)


async def progreso_evaluacion_ia(request: Request):
    """Avance del procesamiento por IA de una evaluación (ver _progreso_ia)."""
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev_id = request.path_params["ev_id"]
    estado = _progreso_ia.get(ev_id)
    if estado is None:
        return JSONResponse({"error": "no hay un procesamiento en curso para esta evaluación"}, status_code=404)
    return JSONResponse(estado)


# ---------------------------------------------------------------------------
# Autenticación (acceso y usuario de demostración)
# ---------------------------------------------------------------------------

async def require_auth(request: Request) -> Usuario | JSONResponse:
    """Devuelve el Usuario autenticado, o una respuesta 401 lista para retornar."""
    header = request.headers.get("authorization", "")
    if not header.startswith("Bearer "):
        return JSONResponse({"error": "No autenticado"}, status_code=401)
    user_id = verificar_token(header[len("Bearer ") :])
    if not user_id:
        return JSONResponse({"error": "Sesión inválida o expirada"}, status_code=401)
    usuario = store.obtener_usuario(user_id)
    if not usuario or not usuario.activo:
        return JSONResponse({"error": "Usuario inactivo"}, status_code=401)
    return usuario


async def require_admin(request: Request) -> Usuario | JSONResponse:
    """Como require_auth, pero exige además el rol ADMIN (gestión de usuarios)."""
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    rol = usuario.rol.value if hasattr(usuario.rol, "value") else usuario.rol
    if rol != "ADMIN":
        return JSONResponse({"error": "Se requiere rol de administrador"}, status_code=403)
    return usuario


class LoginIn(BaseModel):
    email: str = Field(min_length=1)
    password: str = Field(min_length=1)


async def login(request: Request):
    body, error = await _body(request, LoginIn)
    if error:
        return error
    usuario = store.obtener_usuario_por_email(body.email.strip().lower())
    if not usuario or not usuario.activo or not verificar_password(body.password, usuario.password_hash):
        return JSONResponse({"error": "Credenciales inválidas"}, status_code=401)
    token = crear_token(usuario.id)
    return JSONResponse({"token": token, "usuario": usuario_a_dict(usuario)})


async def logout(request: Request):
    # El token es autocontenido (firmado, con expiración): "cerrar sesión"
    # es responsabilidad del cliente, que descarta el token. No hay estado
    # de sesión del lado del servidor que invalidar en este incremento.
    return JSONResponse({"status": "ok"})


async def me(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    return JSONResponse(usuario_a_dict(usuario))


# ---------------------------------------------------------------------------
# Usuarios y roles (administración, RF-XX del incremento 2)
# ---------------------------------------------------------------------------

class UsuarioCrearIn(BaseModel):
    email: str = Field(min_length=1)
    nombre: str = Field(min_length=1)
    password: str = Field(min_length=8)
    rol: str = "CONSULTANT"  # "CONSULTANT" | "ADMIN"

    @field_validator("email")
    @classmethod
    def _email_valido(cls, v):
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            raise ValueError("email con formato inválido")
        return v

    @field_validator("rol")
    @classmethod
    def _rol_valido(cls, v):
        if v not in ("CONSULTANT", "ADMIN"):
            raise ValueError("rol debe ser 'CONSULTANT' o 'ADMIN'")
        return v


class UsuarioEditarIn(BaseModel):
    nombre: str | None = None
    rol: str | None = None
    activo: bool | None = None
    password: str | None = Field(default=None, min_length=8)

    @field_validator("rol")
    @classmethod
    def _rol_valido(cls, v):
        if v is not None and v not in ("CONSULTANT", "ADMIN"):
            raise ValueError("rol debe ser 'CONSULTANT' o 'ADMIN'")
        return v


async def listar_usuarios_endpoint(request: Request):
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    return JSONResponse([usuario_a_dict(u) for u in store.listar_usuarios()])


async def crear_usuario_endpoint(request: Request):
    admin = await require_admin(request)
    if isinstance(admin, JSONResponse):
        return admin
    body, error = await _body(request, UsuarioCrearIn)
    if error:
        return error
    email = body.email.strip().lower()
    if store.obtener_usuario_por_email(email) is not None:
        return JSONResponse({"error": "Ya existe un usuario con ese correo."}, status_code=409)
    nuevo = Usuario(
        email=email,
        nombre=body.nombre,
        password_hash=hash_password(body.password),
        rol=RolUsuario(body.rol),
        activo=True,
    )
    nuevo = store.crear_usuario(nuevo)
    store.registrar_auditoria(AuditEvent(entidad="usuario", entidad_id=nuevo.id, accion="crear", usuario_id=admin.id))
    return JSONResponse(usuario_a_dict(nuevo), status_code=201)


async def editar_usuario_endpoint(request: Request):
    admin = await require_admin(request)
    if isinstance(admin, JSONResponse):
        return admin
    user_id = request.path_params["user_id"]
    existente = store.obtener_usuario(user_id)
    if not existente:
        return JSONResponse({"error": "usuario no encontrado"}, status_code=404)

    body, error = await _body(request, UsuarioEditarIn)
    if error:
        return error

    if existente.id == admin.id and body.activo is False:
        return JSONResponse({"error": "No podés desactivar tu propio usuario."}, status_code=422)
    if existente.id == admin.id and body.rol == "CONSULTANT":
        return JSONResponse({"error": "No podés quitarte a vos mismo el rol de administrador."}, status_code=422)

    actualizado = Usuario(
        id=existente.id,
        email=existente.email,
        nombre=body.nombre if body.nombre is not None else existente.nombre,
        password_hash=hash_password(body.password) if body.password else existente.password_hash,
        rol=RolUsuario(body.rol) if body.rol is not None else existente.rol,
        activo=body.activo if body.activo is not None else existente.activo,
        creado_en=existente.creado_en,
    )
    actualizado = store.editar_usuario(actualizado)
    store.registrar_auditoria(AuditEvent(entidad="usuario", entidad_id=actualizado.id, accion="editar", usuario_id=admin.id))
    return JSONResponse(usuario_a_dict(actualizado))


_NIVELES_ADOPCION = {"alta", "media", "baja"}
_NIVELES_NORMATIVO = {"alto", "medio", "bajo"}
_ESTADOS_VERSION_MARCO = {"preparacion", "vigente", "discontinuada"}
_NIVELES_COBERTURA = {"Alto", "Medio", "Bajo", "No Contemplado"}


class PerfilAdopcionIn(BaseModel):
    complejidad_adopcion: str
    dependencia_tecnologica: str
    foco_normativo: str
    esfuerzo_recursos: str
    permite_certificacion: bool
    aplicable_pyme: bool

    @field_validator("complejidad_adopcion", "dependencia_tecnologica")
    @classmethod
    def _nivel_adopcion_valido(cls, v):
        if v not in _NIVELES_ADOPCION:
            raise ValueError(f"debe ser uno de {sorted(_NIVELES_ADOPCION)}")
        return v

    @field_validator("foco_normativo", "esfuerzo_recursos")
    @classmethod
    def _foco_normativo_valido(cls, v):
        if v not in _NIVELES_NORMATIVO:
            raise ValueError(f"debe ser uno de {sorted(_NIVELES_NORMATIVO)}")
        return v


class VersionMarcoIn(BaseModel):
    """Incorporación de una nueva versión de marco (Anexo C.1, RF-17/RF-18)."""
    version: str = Field(min_length=1)
    estado: str
    perfil: PerfilAdopcionIn
    fuentes: list[str] = Field(min_length=1)
    cobertura: dict[str, str]

    @field_validator("estado")
    @classmethod
    def _estado_valido(cls, v):
        if v not in _ESTADOS_VERSION_MARCO:
            raise ValueError(f"debe ser uno de {sorted(_ESTADOS_VERSION_MARCO)}")
        return v

    @field_validator("fuentes")
    @classmethod
    def _fuentes_no_vacias(cls, v):
        if any(not f.strip() for f in v):
            raise ValueError("ninguna fuente puede estar vacía")
        return v

    @field_validator("cobertura")
    @classmethod
    def _cobertura_completa_y_valida(cls, v):
        ids_catalogo = {c.id for c in CAPACIDADES}
        if set(v.keys()) != ids_catalogo:
            raise ValueError("la cobertura debe cubrir exactamente el catálogo de capacidades vigente")
        if any(nivel not in _NIVELES_COBERTURA for nivel in v.values()):
            raise ValueError(f"cada nivel de cobertura debe ser uno de {sorted(_NIVELES_COBERTURA)}")
        return v


class VersionMarcoCorreccionIn(BaseModel):
    """Corrección sobre una versión existente (Anexo C.1): todos los campos opcionales."""
    version: str | None = None
    estado: str | None = None
    complejidad_adopcion: str | None = None
    dependencia_tecnologica: str | None = None
    foco_normativo: str | None = None
    esfuerzo_recursos: str | None = None
    permite_certificacion: bool | None = None
    aplicable_pyme: bool | None = None
    fuentes: list[str] | None = None
    cobertura: dict[str, str] | None = None

    @field_validator("estado")
    @classmethod
    def _estado_valido(cls, v):
        if v is not None and v not in _ESTADOS_VERSION_MARCO:
            raise ValueError(f"debe ser uno de {sorted(_ESTADOS_VERSION_MARCO)}")
        return v

    @field_validator("complejidad_adopcion", "dependencia_tecnologica")
    @classmethod
    def _nivel_adopcion_valido(cls, v):
        if v is not None and v not in _NIVELES_ADOPCION:
            raise ValueError(f"debe ser uno de {sorted(_NIVELES_ADOPCION)}")
        return v

    @field_validator("foco_normativo", "esfuerzo_recursos")
    @classmethod
    def _foco_normativo_valido(cls, v):
        if v is not None and v not in _NIVELES_NORMATIVO:
            raise ValueError(f"debe ser uno de {sorted(_NIVELES_NORMATIVO)}")
        return v

    @field_validator("fuentes")
    @classmethod
    def _fuentes_no_vacias(cls, v):
        if v is not None and (not v or any(not f.strip() for f in v)):
            raise ValueError("si se corrigen las fuentes, no pueden quedar vacías")
        return v

    @field_validator("cobertura")
    @classmethod
    def _cobertura_valida(cls, v):
        if v is None:
            return v
        ids_catalogo = {c.id for c in CAPACIDADES}
        if not set(v.keys()) <= ids_catalogo:
            raise ValueError("hay capacidades fuera del catálogo vigente")
        if any(nivel not in _NIVELES_COBERTURA for nivel in v.values()):
            raise ValueError(f"cada nivel de cobertura debe ser uno de {sorted(_NIVELES_COBERTURA)}")
        return v


async def listar_versiones_marco(request: Request):
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    marco_id = request.path_params["marco_id"]
    marco = store.obtener_marco(marco_id)
    if not marco:
        return JSONResponse({"error": "marco no encontrado"}, status_code=404)
    items = [
        version_marco_a_dict(v, store.obtener_cobertura_version(v.id))
        for v in sorted(marco.versiones, key=lambda v: v.id)
    ]
    return JSONResponse(
        {"marco": {"id": marco.id, "nombre": marco.nombre, "tipo": marco.tipo, "descripcion_breve": marco.descripcion_breve}, "versiones": items}
    )


async def incorporar_version_marco(request: Request):
    """Incorporación de una nueva versión (Anexo C.1): no altera las versiones
    anteriores ni las evaluaciones que las usaron."""
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    marco_id = request.path_params["marco_id"]
    if not store.obtener_marco(marco_id):
        return JSONResponse({"error": "marco no encontrado"}, status_code=404)

    body, error = await _body(request, VersionMarcoIn)
    if error:
        return error

    perfil = PerfilAdopcionMarco(
        complejidad_adopcion=body.perfil.complejidad_adopcion,
        dependencia_tecnologica=body.perfil.dependencia_tecnologica,
        foco_normativo=body.perfil.foco_normativo,
        esfuerzo_recursos=body.perfil.esfuerzo_recursos,
        permite_certificacion=body.perfil.permite_certificacion,
        aplicable_pyme=body.perfil.aplicable_pyme,
    )
    nueva = store.crear_version_marco(marco_id, body.version, body.estado, perfil, body.fuentes, body.cobertura, usuario.id)
    store.registrar_auditoria(
        AuditEvent(entidad="version_marco", entidad_id=nueva.id, accion="incorporar", usuario_id=usuario.id, detalle=f"marco {marco_id}, versión {body.version}")
    )
    return JSONResponse(version_marco_a_dict(nueva, body.cobertura), status_code=201)


async def corregir_version_marco_endpoint(request: Request):
    """Corrección sobre una versión existente (Anexo C.1): no afecta evaluaciones ya calculadas."""
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    version_marco_id = request.path_params["version_marco_id"]
    if not store.obtener_version_marco(version_marco_id):
        return JSONResponse({"error": "versión de marco no encontrada"}, status_code=404)

    body, error = await _body(request, VersionMarcoCorreccionIn)
    if error:
        return error
    cambios = {k: v for k, v in body.model_dump().items() if v is not None}
    if not cambios:
        return JSONResponse({"error": "no se indicó ningún campo a corregir"}, status_code=422)

    try:
        corregida = store.corregir_version_marco(version_marco_id, cambios, usuario.id)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=422)

    store.registrar_auditoria(
        AuditEvent(entidad="version_marco", entidad_id=version_marco_id, accion="corregir", usuario_id=usuario.id, detalle=", ".join(cambios.keys()))
    )
    return JSONResponse(version_marco_a_dict(corregida, store.obtener_cobertura_version(version_marco_id)))


async def historial_version_marco(request: Request):
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    version_marco_id = request.path_params["version_marco_id"]
    if not store.obtener_version_marco(version_marco_id):
        return JSONResponse({"error": "versión de marco no encontrada"}, status_code=404)
    historial = store.historial_correcciones_version(version_marco_id)
    return JSONResponse(
        [
            {"campo": c.campo, "valor_anterior": c.valor_anterior, "valor_nuevo": c.valor_nuevo, "usuario_id": c.usuario_id, "creado_en": c.creado_en.isoformat()}
            for c in historial
        ]
    )


class UmbralIn(BaseModel):
    valor: float
    nota: str | None = None


async def listar_umbrales(request: Request):
    """Umbrales configurables del motor (apartado 4.8.3 / Anexo B.9, Tabla B.30)."""
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    vigentes = store.obtener_umbrales_vigentes()
    items = [
        {
            "clave": clave,
            "label": meta["label"],
            "descripcion": meta["descripcion"],
            "minimo": meta["minimo"],
            "maximo": meta["maximo"],
            "valor_por_defecto": meta["default"],
            "valor_actual": vigentes[clave],
        }
        for clave, meta in UMBRALES_CATALOGO.items()
    ]
    return JSONResponse(items)


async def editar_umbral(request: Request):
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    clave = request.path_params["clave"]
    body, error = await _body(request, UmbralIn)
    if error:
        return error

    vigentes = store.obtener_umbrales_vigentes()
    try:
        validar_valor(clave, body.valor, vigentes)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=422)

    parametro = store.crear_parametro_configuracion(clave, body.valor, usuario.id, body.nota)
    store.registrar_auditoria(
        AuditEvent(
            entidad="parametro_configuracion", entidad_id=clave, accion="editar", usuario_id=usuario.id,
            detalle=f"nuevo valor: {body.valor}" + (f" ({body.nota})" if body.nota else ""),
        )
    )
    return JSONResponse(
        {"clave": parametro.clave, "valor": parametro.valor, "nota": parametro.nota, "creado_en": parametro.creado_en.isoformat()}
    )


async def historial_umbral(request: Request):
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    clave = request.path_params["clave"]
    if clave not in UMBRALES_CATALOGO:
        return JSONResponse({"error": "parámetro desconocido"}, status_code=404)
    historial = store.historial_parametro(clave)
    return JSONResponse(
        [
            {"valor": p.valor, "nota": p.nota, "creado_por": p.creado_por, "creado_en": p.creado_en.isoformat()}
            for p in historial
        ]
    )


async def estado_componente_ia(request: Request):
    """
    Estado del componente de inteligencia artificial (apartado 5.9 / 6.3.5):
    de solo lectura. El proveedor puede cambiarse (ver app/core/llm.py,
    build_llm_client); este modelo no admite fijar la temperatura como
    parámetro, por eso no se expone como editable acá.
    """
    usuario = await require_admin(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    conectado = bool(os.environ.get("ANTHROPIC_API_KEY"))
    return JSONResponse(
        {
            "proveedor": "anthropic" if conectado else "mock",
            "proveedor_label": "Anthropic (Claude)" if conectado else "Rúbrica determinística (sin conexión)",
            "modelo": "claude-sonnet-5-5" if conectado else None,
            "temperatura": None,
            "temperatura_configurable": False,
        }
    )


# ---------------------------------------------------------------------------
# Esquemas de entrada
# ---------------------------------------------------------------------------

_RE_EMAIL_SIMPLE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class PrioridadIn(BaseModel):
    texto: str = Field(min_length=1)
    orden: int
    descripcion: str | None = None
    horizonte: str | None = None  # "corto" | "mediano" | "largo"

    @field_validator("horizonte")
    @classmethod
    def _horizonte_valido(cls, v):
        if v is not None and v not in ("corto", "mediano", "largo"):
            raise ValueError("horizonte debe ser 'corto', 'mediano' o 'largo'")
        return v


class OrganizacionIn(BaseModel):
    nombre: str = Field(min_length=1)
    sector: str = Field(min_length=1)
    nivel_regulacion: str = "medio"  # "bajo" | "medio" | "alto"
    pais: str = Field(min_length=1)
    localidad: str = Field(min_length=1)
    codigo_postal: str = Field(min_length=1)
    telefono: str | None = None
    email: str | None = None
    entorno_tecnologico_nivel: int = Field(ge=1, le=5, default=2)
    entorno_tecnologico_descripcion: str | None = None
    cantidad_personas: int = Field(gt=0)
    prioridades: list[PrioridadIn] = []
    confirmar_duplicado: bool = False  # true = el usuario ya vio la advertencia y confirma igual

    # Relevamiento para la ponderación de factores de adecuación (Anexo B.9,
    # Tabla B.29). Opcionales: si no se completan, el factor correspondiente
    # conserva el nivel 2 con "sustento parcial" (ver app/core/weighting.py).
    cantidad_sedes: int | None = Field(ge=1, default=None)
    opera_en_mas_de_un_pais: bool | None = None
    cantidad_sistemas_criticos: int | None = Field(ge=0, default=None)
    intercambios_automatizados: bool | None = None
    conviven_sistemas_heredados_y_nube: bool | None = None
    organismo_control_audita: bool | None = None
    certificacion_exigida: bool | None = None
    trata_datos_sensibles: bool | None = None
    personal_gestion_datos: int | None = Field(ge=0, default=None)
    presupuesto_asignado: bool | None = None

    @field_validator("email")
    @classmethod
    def _email_valido(cls, v):
        if v and not _RE_EMAIL_SIMPLE.match(v):
            raise ValueError("email con formato inválido")
        return v

    @field_validator("prioridades")
    @classmethod
    def _prioridades_validas(cls, v):
        if len(v) > 5:
            raise ValueError("no se pueden agregar más de 5 prioridades estratégicas")
        return v


class RespuestaIn(BaseModel):
    capacidad_id: str
    nivel_actual: int = Field(ge=1, le=5)
    justificacion: str | None = None
    evidencia: str | None = None
    observacion: str | None = None


class ObjetivoIn(BaseModel):
    capacidad_id: str
    nivel_objetivo: int = Field(ge=1, le=5)
    justificacion: str | None = None


class EvaluacionCrearIn(BaseModel):
    organizacion_id: str


class RespuestasParcialesIn(BaseModel):
    respuestas: list[RespuestaIn] = []
    objetivos: list[ObjetivoIn] = []


class DuplicadosCheckIn(BaseModel):
    nombre: str = Field(min_length=1)
    pais: str = Field(min_length=1)
    localidad: str = Field(min_length=1)


class ValidacionIn(BaseModel):
    decision: str  # "aprobar" | "observar" | "rechazar"
    observaciones: str | None = None


class AjusteFactorIn(BaseModel):
    nivel: int = Field(ge=1, le=3)
    justificacion: str = Field(min_length=1)


class AjustesPesosIn(BaseModel):
    """Ajuste del consultor al nivel de uno o más factores de adecuación
    (Anexo B.9): el peso nunca se edita de manera directa, solo el nivel, y
    la justificación es obligatoria."""
    ajustes: dict[str, AjusteFactorIn]


_MENSAJES_VALIDACION = {
    "missing": "este campo es obligatorio",
    "string_too_short": "no puede estar vacío",
}


def _mensaje_validacion(exc: ValidationError) -> str:
    """Mensaje legible en español a partir de un ValidationError de pydantic,
    en vez del volcado crudo (que incluye un link a errors.pydantic.dev)."""
    partes = []
    for err in exc.errors():
        campo = ".".join(str(p) for p in err["loc"]) or "valor"
        detalle = _MENSAJES_VALIDACION.get(err["type"], err["msg"])
        partes.append(f"{campo}: {detalle}")
    return "; ".join(partes) or "datos inválidos"


async def _body(request: Request, modelo):
    try:
        data = await request.json()
        return modelo(**data), None
    except json.JSONDecodeError:
        return None, JSONResponse({"error": "el cuerpo de la solicitud no es JSON válido"}, status_code=422)
    except ValidationError as exc:
        return None, JSONResponse({"error": _mensaje_validacion(exc)}, status_code=422)


# ---------------------------------------------------------------------------
# Catálogos (RF-03, consulta transversal de marcos y capacidades)
# ---------------------------------------------------------------------------

async def listar_capacidades(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    return JSONResponse(
        [{"id": c.id, "nombre": c.nombre, "dominio": c.dominio} for c in CAPACIDADES]
    )


async def listar_marcos(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    items = []
    for m in store.obtener_catalogo_marcos():
        vigentes = [v for v in m.versiones if v.estado == "vigente"]
        if not vigentes:
            continue
        v = vigentes[0]
        items.append(
            {
                "id": m.id,
                "nombre": m.nombre,
                "tipo": m.tipo,
                "descripcion_breve": m.descripcion_breve,
                "version_vigente": v.version,
                "complejidad_adopcion": v.perfil_adopcion.complejidad_adopcion,
                "aplicable_pyme": v.perfil_adopcion.aplicable_pyme,
                "permite_certificacion": v.perfil_adopcion.permite_certificacion,
            }
        )
    return JSONResponse(items)


# ---------------------------------------------------------------------------
# Organizaciones
# ---------------------------------------------------------------------------

def _construir_prioridades(entradas: list[PrioridadIn]) -> list[PrioridadEstrategica]:
    return [
        PrioridadEstrategica(texto=p.texto, orden=p.orden, descripcion=p.descripcion, horizonte=p.horizonte)
        for p in entradas
    ]


async def crear_organizacion(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    body, error = await _body(request, OrganizacionIn)
    if error:
        return error

    if not body.telefono and not body.email:
        return JSONResponse({"error": "Se requiere al menos un dato de contacto: teléfono o correo."}, status_code=422)

    if not body.confirmar_duplicado:
        similares = store.buscar_organizaciones_similares(body.nombre, body.pais, body.localidad)
        if similares:
            return JSONResponse(
                {
                    "error": "posible_duplicado",
                    "mensaje": "Ya existe una organización con nombre, país y localidad similares.",
                    "coincidencias": [organizacion_a_dict(o) for o in similares],
                },
                status_code=409,
            )

    categoria_tamano = derivar_categoria_tamano(body.cantidad_personas)
    org = Organizacion(
        nombre=body.nombre,
        sector=body.sector,
        tamano=derivar_tamano_legacy(categoria_tamano),
        nivel_regulacion=body.nivel_regulacion,
        entorno_tecnologico=derivar_entorno_legacy(body.entorno_tecnologico_nivel),
        prioridades_estrategicas=[p.texto for p in body.prioridades],
        pais=body.pais,
        localidad=body.localidad,
        codigo_postal=body.codigo_postal,
        telefono=body.telefono,
        email=body.email,
        entorno_tecnologico_nivel=body.entorno_tecnologico_nivel,
        entorno_tecnologico_descripcion=body.entorno_tecnologico_descripcion,
        cantidad_personas=body.cantidad_personas,
        categoria_tamano=categoria_tamano,
        prioridades=_construir_prioridades(body.prioridades),
        creado_por=usuario.id,
        **{campo: getattr(body, campo) for campo in CAMPOS_RELEVAMIENTO_PONDERACION},
    )
    org = store.crear_organizacion(org)
    store.registrar_auditoria(AuditEvent(entidad="organizacion", entidad_id=org.id, accion="crear", usuario_id=usuario.id))
    return JSONResponse(organizacion_a_dict(org), status_code=201)


async def editar_organizacion(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org_id = request.path_params["org_id"]
    existente = store.obtener_organizacion(org_id)
    if not existente:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    body, error = await _body(request, OrganizacionIn)
    if error:
        return error
    if not body.telefono and not body.email:
        return JSONResponse({"error": "Se requiere al menos un dato de contacto: teléfono o correo."}, status_code=422)

    from datetime import datetime

    categoria_tamano = derivar_categoria_tamano(body.cantidad_personas)
    org = Organizacion(
        id=org_id,
        nombre=body.nombre,
        sector=body.sector,
        tamano=derivar_tamano_legacy(categoria_tamano),
        nivel_regulacion=body.nivel_regulacion,
        entorno_tecnologico=derivar_entorno_legacy(body.entorno_tecnologico_nivel),
        prioridades_estrategicas=[p.texto for p in body.prioridades],
        pais=body.pais,
        localidad=body.localidad,
        codigo_postal=body.codigo_postal,
        telefono=body.telefono,
        email=body.email,
        entorno_tecnologico_nivel=body.entorno_tecnologico_nivel,
        entorno_tecnologico_descripcion=body.entorno_tecnologico_descripcion,
        cantidad_personas=body.cantidad_personas,
        categoria_tamano=categoria_tamano,
        prioridades=_construir_prioridades(body.prioridades),
        **{campo: getattr(body, campo) for campo in CAMPOS_RELEVAMIENTO_PONDERACION},
        creado_en=existente.creado_en,
        creado_por=existente.creado_por,
        actualizado_en=datetime.utcnow(),
        actualizado_por=usuario.id,
    )
    org = store.editar_organizacion(org)
    store.registrar_auditoria(AuditEvent(entidad="organizacion", entidad_id=org.id, accion="editar", usuario_id=usuario.id))
    return JSONResponse(organizacion_a_dict(org))


async def verificar_duplicados(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    body, error = await _body(request, DuplicadosCheckIn)
    if error:
        return error
    similares = store.buscar_organizaciones_similares(body.nombre, body.pais, body.localidad)
    return JSONResponse([organizacion_a_dict(o) for o in similares])


async def listar_organizaciones(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    qp = request.query_params
    try:
        pagina = max(1, int(qp.get("pagina", "1")))
        tamano_pagina = min(100, max(1, int(qp.get("tamano_pagina", "20"))))
    except ValueError:
        return JSONResponse({"error": "pagina/tamano_pagina deben ser numéricos"}, status_code=422)

    orgs, total = store.listar_organizaciones(
        busqueda=qp.get("busqueda") or None,
        pais=qp.get("pais") or None,
        localidad=qp.get("localidad") or None,
        sector=qp.get("sector") or None,
        orden=qp.get("orden", "nombre"),
        pagina=pagina,
        tamano_pagina=tamano_pagina,
    )
    items = []
    for o in orgs:
        count = store.contar_evaluaciones_organizacion(o.id)
        ultima = store.ultima_evaluacion_fecha(o.id)
        items.append(organizacion_a_dict(o, evaluaciones_count=count, ultima_evaluacion=ultima.isoformat() if ultima else None))

    return JSONResponse({"items": items, "total": total, "pagina": pagina, "tamano_pagina": tamano_pagina})


async def obtener_organizacion(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org = store.obtener_organizacion(request.path_params["org_id"])
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)
    count = store.contar_evaluaciones_organizacion(org.id)
    ultima = store.ultima_evaluacion_fecha(org.id)
    return JSONResponse(organizacion_a_dict(org, evaluaciones_count=count, ultima_evaluacion=ultima.isoformat() if ultima else None))


async def listar_evaluaciones_de_organizacion(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org_id = request.path_params["org_id"]
    if not store.obtener_organizacion(org_id):
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)
    evals = store.listar_evaluaciones(organizacion_id=org_id)
    return JSONResponse([evaluacion_a_dict(e, TOTAL_CAPACIDADES) for e in evals])


# ---------------------------------------------------------------------------
# Documentos de respaldo de una organización
# ---------------------------------------------------------------------------

async def subir_documento(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org_id = request.path_params["org_id"]
    if not store.obtener_organizacion(org_id):
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    form = await request.form()
    archivo = form.get("archivo")
    if archivo is None or not hasattr(archivo, "filename") or not archivo.filename:
        return JSONResponse({"error": "Se requiere un archivo en el campo 'archivo'."}, status_code=422)

    contenido = await archivo.read()
    if len(contenido) > MAX_DOCUMENTO_BYTES:
        return JSONResponse({"error": "El archivo supera el tamaño máximo permitido (20 MB)."}, status_code=413)

    nombre_archivo = guardar_archivo(org_id, archivo.filename, contenido)
    doc = Documento(
        organizacion_id=org_id,
        nombre_original=archivo.filename,
        nombre_archivo=nombre_archivo,
        tipo_mime=archivo.content_type,
        tamano_bytes=len(contenido),
        creado_por=usuario.id,
    )
    doc = store.crear_documento(doc)
    store.registrar_auditoria(AuditEvent(entidad="documento", entidad_id=doc.id, accion="crear", usuario_id=usuario.id))
    return JSONResponse(documento_a_dict(doc), status_code=201)


async def listar_documentos_endpoint(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org_id = request.path_params["org_id"]
    if not store.obtener_organizacion(org_id):
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)
    docs = store.listar_documentos(org_id)
    return JSONResponse([documento_a_dict(d) for d in docs])


async def descargar_documento(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org_id = request.path_params["org_id"]
    doc_id = request.path_params["doc_id"]
    doc = store.obtener_documento(org_id, doc_id)
    if not doc:
        return JSONResponse({"error": "documento no encontrado"}, status_code=404)
    ruta = ruta_de(org_id, doc.nombre_archivo)
    if not ruta.exists():
        return JSONResponse({"error": "el archivo ya no está disponible en el servidor"}, status_code=410)
    return FileResponse(ruta, filename=doc.nombre_original, media_type=doc.tipo_mime or "application/octet-stream")


async def eliminar_documento_endpoint(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    org_id = request.path_params["org_id"]
    doc_id = request.path_params["doc_id"]
    doc = store.obtener_documento(org_id, doc_id)
    if not doc:
        return JSONResponse({"error": "documento no encontrado"}, status_code=404)
    eliminar_archivo(org_id, doc.nombre_archivo)
    store.eliminar_documento(org_id, doc_id)
    store.registrar_auditoria(AuditEvent(entidad="documento", entidad_id=doc_id, accion="eliminar", usuario_id=usuario.id))
    return JSONResponse({"status": "ok"})


# ---------------------------------------------------------------------------
# Evaluaciones: crear (borrador) -> guardar parcial -> finalizar (motor)
# ---------------------------------------------------------------------------

async def crear_evaluacion(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    body, error = await _body(request, EvaluacionCrearIn)
    if error:
        return error

    org = store.obtener_organizacion(body.organizacion_id)
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    activa = store.evaluacion_activa_de_organizacion(org.id)
    if activa:
        return JSONResponse(
            {
                "error": "evaluacion_activa_existente",
                "mensaje": "Ya existe una evaluación incompleta para esta organización. Continuala en vez de crear una nueva.",
                "evaluacion": evaluacion_a_dict(activa, TOTAL_CAPACIDADES),
            },
            status_code=409,
        )

    ev = Evaluacion(organizacion_id=org.id, creado_por=usuario.id)
    ev = store.crear_evaluacion(ev)
    store.registrar_auditoria(AuditEvent(entidad="evaluacion", entidad_id=ev.id, accion="crear", usuario_id=usuario.id))
    return JSONResponse(evaluacion_a_dict(ev, TOTAL_CAPACIDADES), status_code=201)


async def guardar_respuestas_parciales(request: Request):
    """Guardado parcial (punto 7): permite dejar la evaluación a medias y continuarla después."""
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev_id = request.path_params["ev_id"]
    ev = store.obtener_evaluacion(ev_id)
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado.value not in ESTADOS_EVALUACION_ACTIVOS:
        return JSONResponse({"error": "la evaluación ya fue finalizada; no admite más cambios"}, status_code=409)

    body, error = await _body(request, RespuestasParcialesIn)
    if error:
        return error

    objetivos_por_cap = {o.capacidad_id: o.nivel_objetivo for o in body.objetivos}
    for r in body.respuestas:
        if r.capacidad_id in objetivos_por_cap and objetivos_por_cap[r.capacidad_id] < r.nivel_actual:
            return JSONResponse(
                {
                    "error": "objetivo_menor_a_actual",
                    "mensaje": f"En '{r.capacidad_id}' el nivel objetivo no puede ser menor que el nivel actual.",
                },
                status_code=422,
            )

    respuestas = [
        RespuestaRelevamiento(
            capacidad_id=r.capacidad_id,
            nivel_actual=r.nivel_actual,
            justificacion=r.justificacion,
            evidencia=r.evidencia,
            observacion=r.observacion,
        )
        for r in body.respuestas
    ]
    objetivos = [
        ObjetivoMejora(capacidad_id=o.capacidad_id, nivel_objetivo=o.nivel_objetivo, justificacion=o.justificacion)
        for o in body.objetivos
    ]
    ev = store.guardar_respuestas_parciales(ev_id, respuestas, objetivos, usuario.id)
    store.registrar_auditoria(AuditEvent(entidad="evaluacion", entidad_id=ev.id, accion="editar", usuario_id=usuario.id))
    return JSONResponse(evaluacion_a_dict(ev, TOTAL_CAPACIDADES))


async def calcular_pesos_evaluacion(request: Request):
    """
    Primer paso, rápido y sin IA (ver orchestrator.calcular_ponderacion):
    calcula brechas y pesos, y deja la evaluación en PONDERACION_PENDIENTE
    para que el consultor la revise o ajuste antes de disparar la
    evaluación final (finalizar_evaluacion), que sí usa el componente de
    IA y puede tardar varios minutos.
    """
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev_id = request.path_params["ev_id"]
    ev = store.obtener_evaluacion(ev_id)
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado.value not in ESTADOS_EVALUACION_ACTIVOS:
        return JSONResponse({"error": "la evaluación ya fue finalizada"}, status_code=409)

    ids_capacidades = {c.id for c in CAPACIDADES}
    respondidas = {r.capacidad_id for r in ev.respuestas}
    con_objetivo = {o.capacidad_id for o in ev.objetivos}
    faltantes = sorted(ids_capacidades - (respondidas & con_objetivo))
    if faltantes:
        return JSONResponse(
            {
                "error": "evaluacion_incompleta",
                "mensaje": "Faltan capacidades por completar (nivel actual y objetivo).",
                "capacidades_incompletas": faltantes,
            },
            status_code=422,
        )

    objetivos_por_cap = {o.capacidad_id: o.nivel_objetivo for o in ev.objetivos}
    invalidas = [r.capacidad_id for r in ev.respuestas if objetivos_por_cap[r.capacidad_id] < r.nivel_actual]
    if invalidas:
        return JSONResponse(
            {
                "error": "objetivo_menor_a_actual",
                "mensaje": "El nivel objetivo no puede ser menor que el nivel actual.",
                "capacidades": invalidas,
            },
            status_code=422,
        )

    org = store.obtener_organizacion(ev.organizacion_id)
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    ev = calcular_ponderacion(ev, org, store.obtener_umbrales_vigentes())
    ev.actualizado_por = usuario.id
    ev = store.guardar_ponderacion_evaluacion(ev)
    store.registrar_auditoria(
        AuditEvent(entidad="evaluacion", entidad_id=ev.id, accion="calcular_ponderacion", usuario_id=usuario.id)
    )
    return JSONResponse(evaluacion_a_dict(ev, TOTAL_CAPACIDADES))


async def ajustar_pesos_pendiente_evaluacion(request: Request):
    """
    Ajuste del consultor al nivel de un factor ANTES de la evaluación final
    (mientras la evaluación está en PONDERACION_PENDIENTE): a diferencia de
    ajustar_pesos_evaluacion, no reprocesa nada costoso — recalcula pesos y
    detalle al instante (orchestrator.calcular_ponderacion no usa IA).
    """
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev_id = request.path_params["ev_id"]
    ev = store.obtener_evaluacion(ev_id)
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado != EstadoEvaluacion.PONDERACION_PENDIENTE:
        return JSONResponse(
            {"error": "Solo se puede ajustar la ponderación pendiente antes de generar la evaluación final."},
            status_code=409,
        )

    body, error = await _body(request, AjustesPesosIn)
    if error:
        return error
    if not body.ajustes:
        return JSONResponse({"error": "se requiere al menos un ajuste"}, status_code=422)

    org = store.obtener_organizacion(ev.organizacion_id)
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    ahora = datetime.utcnow().isoformat()
    nuevos_ajustes = {
        factor: {
            "nivel": a.nivel,
            "justificacion": a.justificacion.strip(),
            "ajustado_por": usuario.id,
            "ajustado_en": ahora,
        }
        for factor, a in body.ajustes.items()
    }
    ajustes_finales = {**ev.ajustes_pesos, **nuevos_ajustes}

    umbrales_vigentes = store.obtener_umbrales_vigentes()
    brechas = calcular_brechas(ev.respuestas, ev.objetivos)
    try:
        calcular_pesos(brechas, org, ajustes_finales, umbrales_vigentes)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=422)

    store.guardar_ajustes_pesos(ev.id, ajustes_finales)
    ev = store.obtener_evaluacion(ev.id)

    ev = calcular_ponderacion(ev, org, umbrales_vigentes)
    ev.actualizado_por = usuario.id
    ev = store.guardar_ponderacion_evaluacion(ev)
    store.registrar_auditoria(
        AuditEvent(entidad="evaluacion", entidad_id=ev.id, accion="ajustar_pesos_pendiente", usuario_id=usuario.id)
    )
    return JSONResponse(evaluacion_a_dict(ev, TOTAL_CAPACIDADES))


async def finalizar_evaluacion(request: Request):
    """
    Evaluación final: dispara el motor de recomendación (procesar_evaluacion,
    sin modificar), que sí usa el componente de IA. Requiere que la
    ponderación ya haya sido calculada (calcular_pesos_evaluacion) y, si el
    consultor quiso, ajustada (ajustar_pesos_pendiente_evaluacion).
    """
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev_id = request.path_params["ev_id"]
    ev = store.obtener_evaluacion(ev_id)
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado != EstadoEvaluacion.PONDERACION_PENDIENTE:
        return JSONResponse(
            {"error": "Hay que calcular (y, si hace falta, ajustar) la ponderación antes de generar la evaluación final."},
            status_code=409,
        )

    org = store.obtener_organizacion(ev.organizacion_id)
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    # Procesamiento autónomo e ininterrumpido (5.5) — función sin modificar.
    # Corre en segundo plano (puede tardar con el componente de IA conectado
    # a un modelo real): la respuesta vuelve enseguida con el total de
    # llamadas previstas, y la interfaz sondea progreso_evaluacion_ia.
    tarea = _disparar_procesamiento_en_background(
        ev, org, usuario.id, "finalizar",
        store.obtener_umbrales_vigentes(), store.obtener_catalogo_marcos(), store.obtener_matriz_cobertura(),
        con_contexto=True,
    )
    return JSONResponse({"estado": "procesando", "evaluacion_id": ev.id, "total_pasos_ia": _progreso_ia[ev.id]["total"]}, background=tarea)


async def ajustar_pesos_evaluacion(request: Request):
    """
    Ajuste del consultor al nivel de un factor de adecuación (Anexo B.9): el
    consultor puede modificar el nivel (no el peso de manera directa) con
    justificación obligatoria. Reprocesa la evaluación (procesar_evaluacion,
    sin modificar) para que el nuevo nivel se refleje en los pesos, el
    ranking, la recomendación y el roadmap.
    """
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev_id = request.path_params["ev_id"]
    ev = store.obtener_evaluacion(ev_id)
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado.value not in ("pendiente_validacion", "observado_reproceso"):
        return JSONResponse(
            {"error": "Solo se puede ajustar la ponderación de una evaluación procesada y aún no validada."},
            status_code=409,
        )

    body, error = await _body(request, AjustesPesosIn)
    if error:
        return error
    if not body.ajustes:
        return JSONResponse({"error": "se requiere al menos un ajuste"}, status_code=422)

    org = store.obtener_organizacion(ev.organizacion_id)
    if not org:
        return JSONResponse({"error": "organización no encontrada"}, status_code=404)

    ahora = datetime.utcnow().isoformat()
    nuevos_ajustes = {
        factor: {
            "nivel": a.nivel,
            "justificacion": a.justificacion.strip(),
            "ajustado_por": usuario.id,
            "ajustado_en": ahora,
        }
        for factor, a in body.ajustes.items()
    }
    ajustes_finales = {**ev.ajustes_pesos, **nuevos_ajustes}

    # Se valida con la misma regla que aplicará el reprocesamiento, para
    # devolver 422 (y no un error interno) ante un factor inexistente, un
    # nivel inválido o una justificación vacía.
    umbrales_vigentes = store.obtener_umbrales_vigentes()
    brechas = calcular_brechas(ev.respuestas, ev.objetivos)
    try:
        calcular_pesos(brechas, org, ajustes_finales, umbrales_vigentes)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=422)

    store.guardar_ajustes_pesos(ev.id, ajustes_finales)
    ev = store.obtener_evaluacion(ev.id)

    tarea = _disparar_procesamiento_en_background(
        ev, org, usuario.id, "ajustar_pesos",
        umbrales_vigentes, store.obtener_catalogo_marcos(), store.obtener_matriz_cobertura(),
    )
    return JSONResponse({"estado": "procesando", "evaluacion_id": ev.id, "total_pasos_ia": _progreso_ia[ev.id]["total"]}, background=tarea)


async def listar_evaluaciones(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    qp = request.query_params
    evals = store.listar_evaluaciones(
        organizacion_id=qp.get("organizacion_id") or None,
        estado=qp.get("estado") or None,
        responsable=qp.get("responsable") or None,
    )
    items = []
    for e in evals:
        org = store.obtener_organizacion(e.organizacion_id)
        d = evaluacion_a_dict(e, TOTAL_CAPACIDADES)
        d["organizacion_nombre"] = org.nombre if org else None
        items.append(d)
    return JSONResponse(items)


async def obtener_evaluacion(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev = store.obtener_evaluacion(request.path_params["ev_id"])
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    return JSONResponse(evaluacion_a_dict(ev, TOTAL_CAPACIDADES))


async def validar_evaluacion_endpoint(request: Request):
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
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

    ev = store.guardar_validacion_evaluacion(ev)
    store.registrar_auditoria(AuditEvent(entidad="evaluacion", entidad_id=ev.id, accion="validar", usuario_id=usuario.id, detalle=body.decision))
    return JSONResponse(evaluacion_a_dict(ev, TOTAL_CAPACIDADES))


async def generar_informe(request: Request):
    """RF-16: informe disponible únicamente sobre una evaluación aprobada."""
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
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
            "evaluacion": evaluacion_a_dict(ev, TOTAL_CAPACIDADES),
        }
    )


async def generar_informe_pdf(request: Request):
    """RF-16: versión descargable en PDF del informe (misma condición: solo
    sobre una evaluación aprobada)."""
    usuario = await require_auth(request)
    if isinstance(usuario, JSONResponse):
        return usuario
    ev = store.obtener_evaluacion(request.path_params["ev_id"])
    if not ev:
        return JSONResponse({"error": "evaluación no encontrada"}, status_code=404)
    if ev.estado != EstadoEvaluacion.APROBADO:
        return JSONResponse(
            {"error": "el informe solo puede generarse sobre una evaluación aprobada"},
            status_code=409,
        )
    org = store.obtener_organizacion(ev.organizacion_id)
    pdf_bytes = generar_pdf_evaluacion(ev, org)
    nombre_org_seguro = "".join(c if c.isalnum() else "-" for c in org.nombre).strip("-") or "organizacion"
    nombre_archivo = f"informe-evaluacion-{ev.numero}-{nombre_org_seguro}.pdf"
    return Response(
        pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{nombre_archivo}"'},
    )


async def healthcheck(request: Request):
    return JSONResponse({"status": "ok"})


@asynccontextmanager
async def lifespan(app: Starlette):
    seed_usuario_demo()
    seed_catalogo_marcos()
    seed_organizacion_demo()
    yield


routes = [
    Route("/health", healthcheck),
    Route("/auth/login", login, methods=["POST"]),
    Route("/auth/logout", logout, methods=["POST"]),
    Route("/auth/me", me, methods=["GET"]),
    Route("/usuarios", listar_usuarios_endpoint, methods=["GET"]),
    Route("/usuarios", crear_usuario_endpoint, methods=["POST"]),
    Route("/usuarios/{user_id}", editar_usuario_endpoint, methods=["PATCH"]),
    Route("/marcos/{marco_id}/versiones", listar_versiones_marco, methods=["GET"]),
    Route("/marcos/{marco_id}/versiones", incorporar_version_marco, methods=["POST"]),
    Route("/marcos/versiones/{version_marco_id}", corregir_version_marco_endpoint, methods=["PATCH"]),
    Route("/marcos/versiones/{version_marco_id}/correcciones", historial_version_marco, methods=["GET"]),
    Route("/sistema/ia", estado_componente_ia, methods=["GET"]),
    Route("/sistema/umbrales", listar_umbrales, methods=["GET"]),
    Route("/sistema/umbrales/{clave}", editar_umbral, methods=["PATCH"]),
    Route("/sistema/umbrales/{clave}/historial", historial_umbral, methods=["GET"]),
    Route("/capacidades", listar_capacidades),
    Route("/marcos", listar_marcos),
    Route("/organizaciones", crear_organizacion, methods=["POST"]),
    Route("/organizaciones", listar_organizaciones, methods=["GET"]),
    Route("/organizaciones/duplicados", verificar_duplicados, methods=["POST"]),
    Route("/organizaciones/{org_id}", obtener_organizacion, methods=["GET"]),
    Route("/organizaciones/{org_id}", editar_organizacion, methods=["PUT"]),
    Route("/organizaciones/{org_id}/evaluaciones", listar_evaluaciones_de_organizacion, methods=["GET"]),
    Route("/organizaciones/{org_id}/documentos", subir_documento, methods=["POST"]),
    Route("/organizaciones/{org_id}/documentos", listar_documentos_endpoint, methods=["GET"]),
    Route("/organizaciones/{org_id}/documentos/{doc_id}", descargar_documento, methods=["GET"]),
    Route("/organizaciones/{org_id}/documentos/{doc_id}", eliminar_documento_endpoint, methods=["DELETE"]),
    Route("/evaluaciones", crear_evaluacion, methods=["POST"]),
    Route("/evaluaciones", listar_evaluaciones, methods=["GET"]),
    Route("/evaluaciones/{ev_id}", obtener_evaluacion, methods=["GET"]),
    Route("/evaluaciones/{ev_id}/respuestas", guardar_respuestas_parciales, methods=["PATCH"]),
    Route("/evaluaciones/{ev_id}/calcular-pesos", calcular_pesos_evaluacion, methods=["POST"]),
    Route("/evaluaciones/{ev_id}/ajustar-pesos-pendiente", ajustar_pesos_pendiente_evaluacion, methods=["POST"]),
    Route("/evaluaciones/{ev_id}/finalizar", finalizar_evaluacion, methods=["POST"]),
    Route("/evaluaciones/{ev_id}/progreso-ia", progreso_evaluacion_ia, methods=["GET"]),
    Route("/evaluaciones/{ev_id}/ajustar-pesos", ajustar_pesos_evaluacion, methods=["POST"]),
    Route("/evaluaciones/{ev_id}/validar", validar_evaluacion_endpoint, methods=["POST"]),
    Route("/evaluaciones/{ev_id}/informe", generar_informe, methods=["GET"]),
    Route("/evaluaciones/{ev_id}/informe/pdf", generar_informe_pdf, methods=["GET"]),
]

_WEB_DIR = Path(__file__).resolve().parent.parent.parent / "web"
if _WEB_DIR.is_dir():
    # Frontend estático (HTML/CSS/JS fiel al mockup, sin build step) servido
    # desde el mismo origen que la API: se monta al final de la lista de
    # rutas para que nunca haga sombra a los endpoints /auth, /organizaciones, etc.
    routes.append(Mount("/", app=StaticFiles(directory=str(_WEB_DIR), html=True), name="web"))

app = Starlette(debug=False, routes=routes, lifespan=lifespan)
