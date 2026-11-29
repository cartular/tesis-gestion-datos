"""
Repositorio persistente (incremento: reemplaza app/api/store.py en memoria).

Traduce entre las filas SQLAlchemy (app/db/orm.py) y los dataclasses del
núcleo de dominio (app/core/models.py), que siguen sin depender de
SQLAlchemy ni de la API web. app/api/main.py sigue viendo la misma clase
`store` de antes; sus métodos originales (crear_organizacion,
obtener_organizacion, listar_organizaciones, crear_evaluacion,
obtener_evaluacion, listar_evaluaciones) se conservan con la misma firma
para no romper nada de lo ya existente, y se agregan los métodos nuevos que
necesita este incremento.
"""
from __future__ import annotations

import json
import re
import unicodedata
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.configuracion import umbrales_por_defecto
from app.core.models import (
    AuditEvent,
    Documento,
    Evaluacion,
    EstadoEvaluacion,
    ObjetivoMejora,
    Organizacion,
    ParametroConfiguracion,
    PrioridadEstrategica,
    Recomendacion,
    RespuestaRelevamiento,
    ResultadoConsolidado,
    Roadmap,
    Usuario,
    derivar_entorno_legacy,
    derivar_tamano_legacy,
)
from app.core.models import AccionRoadmap as _AccionRoadmap
from app.core.models import Brecha, ResultadoAdecuacion, ValoracionFactor, NivelValoracion, NivelCobertura

from app.db.engine import SessionLocal
from app.db.orm import (
    AuditEventORM,
    DocumentoORM,
    EvaluacionORM,
    ObjetivoORM,
    OrganizacionORM,
    ParametroConfiguracionORM,
    PrioridadORM,
    RespuestaORM,
    UserORM,
)


# Datos del relevamiento usados para la ponderación de factores de adecuación
# (Anexo B.9, Tabla B.29): mismos nombres en Organizacion, OrganizacionORM y
# el schema de la API (app/api/main.py:OrganizacionIn).
CAMPOS_RELEVAMIENTO_PONDERACION = (
    "cantidad_sedes",
    "opera_en_mas_de_un_pais",
    "cantidad_sistemas_criticos",
    "intercambios_automatizados",
    "conviven_sistemas_heredados_y_nube",
    "organismo_control_audita",
    "certificacion_exigida",
    "trata_datos_sensibles",
    "personal_gestion_datos",
    "presupuesto_asignado",
)


def normalizar_texto(valor: str) -> str:
    """Minúsculas, sin tildes, espacios repetidos colapsados (para dedup)."""
    valor = valor.strip().lower()
    valor = "".join(c for c in unicodedata.normalize("NFD", valor) if unicodedata.category(c) != "Mn")
    valor = re.sub(r"\s+", " ", valor)
    return valor


# ---------------------------------------------------------------------------
# Conversión ORM -> dataclass
# ---------------------------------------------------------------------------

def _usuario_de_orm(row: UserORM) -> Usuario:
    return Usuario(
        id=row.id,
        email=row.email,
        nombre=row.nombre,
        password_hash=row.password_hash,
        rol=row.rol,
        activo=row.activo,
        creado_en=row.creado_en,
    )


def _organizacion_de_orm(row: OrganizacionORM) -> Organizacion:
    prioridades = [
        PrioridadEstrategica(id=p.id, texto=p.texto, orden=p.orden, descripcion=p.descripcion, horizonte=p.horizonte)
        for p in sorted(row.prioridades, key=lambda p: p.orden)
    ]
    return Organizacion(
        id=row.id,
        nombre=row.nombre,
        sector=row.sector,
        tamano=derivar_tamano_legacy(row.categoria_tamano),
        nivel_regulacion=row.nivel_regulacion,
        entorno_tecnologico=derivar_entorno_legacy(row.entorno_tecnologico_nivel),
        prioridades_estrategicas=[p.texto for p in prioridades],
        pais=row.pais,
        localidad=row.localidad,
        codigo_postal=row.codigo_postal,
        telefono=row.telefono,
        email=row.email,
        entorno_tecnologico_nivel=row.entorno_tecnologico_nivel,
        entorno_tecnologico_descripcion=row.entorno_tecnologico_descripcion,
        cantidad_personas=row.cantidad_personas,
        categoria_tamano=row.categoria_tamano,
        prioridades=prioridades,
        **{campo: getattr(row, campo) for campo in CAMPOS_RELEVAMIENTO_PONDERACION},
        creado_en=row.creado_en,
        creado_por=row.creado_por,
        actualizado_en=row.actualizado_en,
        actualizado_por=row.actualizado_por,
    )


def _resultado_de_json(data: dict | None) -> ResultadoConsolidado | None:
    if not data:
        return None
    return ResultadoConsolidado(
        brechas=[Brecha(**b) for b in data["brechas"]],
        ranking=[
            ResultadoAdecuacion(
                version_marco_id=r["version_marco_id"],
                marco_id=r["marco_id"],
                marco_nombre=r["marco_nombre"],
                valoraciones=[
                    ValoracionFactor(
                        factor=v["factor"],
                        nivel=NivelValoracion(v["nivel"]),
                        justificacion=v["justificacion"],
                        generado_por=v["generado_por"],
                    )
                    for v in r["valoraciones"]
                ],
                pesos=r["pesos"],
                nivel_adecuacion=r["nivel_adecuacion"],
                cobertura_capacidades_prioritarias={
                    k: NivelCobertura(v) for k, v in r["cobertura_capacidades_prioritarias"].items()
                },
            )
            for r in data["ranking"]
        ],
        recomendacion=Recomendacion(**data["recomendacion"]),
        roadmap=Roadmap(acciones=[_AccionRoadmap(**a) for a in data["roadmap"]["acciones"]]),
        explicacion_general=data["explicacion_general"],
        detalle_pesos=data.get("detalle_pesos", {}),
        explicacion_pesos=data.get("explicacion_pesos", ""),
    )


def _resultado_a_json(resultado: ResultadoConsolidado | None) -> str | None:
    if resultado is None:
        return None

    def _default(o):
        if isinstance(o, datetime):
            return o.isoformat()
        if hasattr(o, "value"):  # Enum
            return o.value
        raise TypeError(f"No serializable: {o!r}")

    payload = {
        "brechas": [
            {"capacidad_id": b.capacidad_id, "estado_actual": b.estado_actual, "estado_objetivo": b.estado_objetivo}
            for b in resultado.brechas
        ],
        "ranking": [
            {
                "version_marco_id": r.version_marco_id,
                "marco_id": r.marco_id,
                "marco_nombre": r.marco_nombre,
                "valoraciones": [
                    {
                        "factor": v.factor,
                        "nivel": v.nivel.value,
                        "justificacion": v.justificacion,
                        "generado_por": v.generado_por,
                    }
                    for v in r.valoraciones
                ],
                "pesos": r.pesos,
                "nivel_adecuacion": r.nivel_adecuacion,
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
    return json.dumps(payload, default=_default)


def _parametro_de_orm(row: ParametroConfiguracionORM) -> ParametroConfiguracion:
    return ParametroConfiguracion(
        id=row.id, clave=row.clave, valor=row.valor, nota=row.nota,
        creado_por=row.creado_por, creado_en=row.creado_en,
    )


def _documento_de_orm(row: DocumentoORM) -> Documento:
    return Documento(
        id=row.id,
        organizacion_id=row.organizacion_id,
        nombre_original=row.nombre_original,
        nombre_archivo=row.nombre_archivo,
        tipo_mime=row.tipo_mime,
        tamano_bytes=row.tamano_bytes,
        creado_por=row.creado_por,
        creado_en=row.creado_en,
    )


def _evaluacion_de_orm(row: EvaluacionORM) -> Evaluacion:
    return Evaluacion(
        id=row.id,
        organizacion_id=row.organizacion_id,
        estado=EstadoEvaluacion(row.estado),
        respuestas=[
            RespuestaRelevamiento(
                capacidad_id=r.capacidad_id,
                nivel_actual=r.nivel_actual,
                justificacion=r.justificacion,
                evidencia=r.evidencia,
                observacion=r.observacion,
            )
            for r in row.respuestas
        ],
        objetivos=[
            ObjetivoMejora(capacidad_id=o.capacidad_id, nivel_objetivo=o.nivel_objetivo, justificacion=o.justificacion)
            for o in row.objetivos
        ],
        resultado=_resultado_de_json(json.loads(row.resultado_json) if row.resultado_json else None),
        observaciones_validacion=row.observaciones_validacion,
        contexto=json.loads(row.contexto_json) if row.contexto_json else {},
        ajustes_pesos=json.loads(row.ajustes_pesos_json) if row.ajustes_pesos_json else {},
        creado_en=row.creado_en,
        creado_por=row.creado_por,
        actualizado_en=row.actualizado_en,
        actualizado_por=row.actualizado_por,
        procesado_en=row.procesado_en,
        validado_en=row.validado_en,
    )


class SQLStore:
    """Repositorio persistente. Misma superficie que el MemoryStore original + métodos nuevos."""

    def _session(self) -> Session:
        return SessionLocal()

    # --- Usuarios --------------------------------------------------------
    def crear_usuario(self, usuario: Usuario) -> Usuario:
        with self._session() as s:
            s.add(
                UserORM(
                    id=usuario.id,
                    email=usuario.email,
                    nombre=usuario.nombre,
                    password_hash=usuario.password_hash,
                    rol=usuario.rol.value if hasattr(usuario.rol, "value") else usuario.rol,
                    activo=usuario.activo,
                    creado_en=usuario.creado_en,
                )
            )
            s.commit()
        return usuario

    def obtener_usuario_por_email(self, email: str) -> Usuario | None:
        with self._session() as s:
            row = s.execute(select(UserORM).where(UserORM.email == email)).scalar_one_or_none()
            return _usuario_de_orm(row) if row else None

    def obtener_usuario(self, user_id: str) -> Usuario | None:
        with self._session() as s:
            row = s.get(UserORM, user_id)
            return _usuario_de_orm(row) if row else None

    def listar_usuarios(self) -> list[Usuario]:
        with self._session() as s:
            filas = s.execute(select(UserORM).order_by(UserORM.creado_en)).scalars().all()
            return [_usuario_de_orm(r) for r in filas]

    def editar_usuario(self, usuario: Usuario) -> Usuario:
        with self._session() as s:
            row = s.get(UserORM, usuario.id)
            if row is None:
                raise ValueError(f"Usuario {usuario.id} no encontrado")
            row.nombre = usuario.nombre
            row.rol = usuario.rol.value if hasattr(usuario.rol, "value") else usuario.rol
            row.activo = usuario.activo
            row.password_hash = usuario.password_hash
            s.commit()
            s.refresh(row)
            return _usuario_de_orm(row)

    # --- Organizaciones ----------------------------------------------------
    def crear_organizacion(self, org: Organizacion) -> Organizacion:
        with self._session() as s:
            row = OrganizacionORM(
                id=org.id,
                nombre=org.nombre,
                nombre_normalizado=normalizar_texto(org.nombre),
                sector=org.sector,
                nivel_regulacion=org.nivel_regulacion,
                pais=org.pais,
                localidad=org.localidad,
                codigo_postal=org.codigo_postal,
                telefono=org.telefono,
                email=org.email,
                entorno_tecnologico_nivel=org.entorno_tecnologico_nivel,
                entorno_tecnologico_descripcion=org.entorno_tecnologico_descripcion,
                cantidad_personas=org.cantidad_personas,
                categoria_tamano=org.categoria_tamano,
                creado_en=org.creado_en,
                creado_por=org.creado_por,
                **{campo: getattr(org, campo) for campo in CAMPOS_RELEVAMIENTO_PONDERACION},
            )
            row.prioridades = [
                PrioridadORM(id=p.id, texto=p.texto, orden=p.orden, descripcion=p.descripcion, horizonte=p.horizonte)
                for p in org.prioridades
            ]
            s.add(row)
            s.commit()
            s.refresh(row)
            return _organizacion_de_orm(row)

    def editar_organizacion(self, org: Organizacion) -> Organizacion:
        with self._session() as s:
            row = s.get(OrganizacionORM, org.id, options=[joinedload(OrganizacionORM.prioridades)])
            if row is None:
                raise ValueError(f"Organización {org.id} no encontrada")
            row.nombre = org.nombre
            row.nombre_normalizado = normalizar_texto(org.nombre)
            row.sector = org.sector
            row.nivel_regulacion = org.nivel_regulacion
            row.pais = org.pais
            row.localidad = org.localidad
            row.codigo_postal = org.codigo_postal
            row.telefono = org.telefono
            row.email = org.email
            row.entorno_tecnologico_nivel = org.entorno_tecnologico_nivel
            row.entorno_tecnologico_descripcion = org.entorno_tecnologico_descripcion
            row.cantidad_personas = org.cantidad_personas
            row.categoria_tamano = org.categoria_tamano
            for campo in CAMPOS_RELEVAMIENTO_PONDERACION:
                setattr(row, campo, getattr(org, campo))
            row.actualizado_en = org.actualizado_en or datetime.utcnow()
            row.actualizado_por = org.actualizado_por
            row.prioridades = [
                PrioridadORM(id=p.id, texto=p.texto, orden=p.orden, descripcion=p.descripcion, horizonte=p.horizonte)
                for p in org.prioridades
            ]
            s.commit()
            s.refresh(row)
            return _organizacion_de_orm(row)

    def obtener_organizacion(self, org_id: str) -> Organizacion | None:
        with self._session() as s:
            row = s.get(OrganizacionORM, org_id, options=[joinedload(OrganizacionORM.prioridades)])
            return _organizacion_de_orm(row) if row else None

    def listar_organizaciones(
        self,
        busqueda: str | None = None,
        pais: str | None = None,
        localidad: str | None = None,
        sector: str | None = None,
        solo_activas: bool = True,
        orden: str = "nombre",
        pagina: int = 1,
        tamano_pagina: int = 20,
    ) -> tuple[list[Organizacion], int]:
        with self._session() as s:
            stmt = select(OrganizacionORM).options(joinedload(OrganizacionORM.prioridades))
            if solo_activas:
                stmt = stmt.where(OrganizacionORM.activa.is_(True))
            if busqueda:
                stmt = stmt.where(OrganizacionORM.nombre_normalizado.like(f"%{normalizar_texto(busqueda)}%"))
            if pais:
                stmt = stmt.where(OrganizacionORM.pais == pais)
            if localidad:
                stmt = stmt.where(OrganizacionORM.localidad == localidad)
            if sector:
                stmt = stmt.where(OrganizacionORM.sector == sector)

            columnas_orden = {
                "nombre": OrganizacionORM.nombre,
                "creado_en": OrganizacionORM.creado_en,
                "pais": OrganizacionORM.pais,
            }
            columna = columnas_orden.get(orden, OrganizacionORM.nombre)
            stmt = stmt.order_by(columna)

            todas = list(s.execute(stmt).unique().scalars().all())
            total = len(todas)
            inicio = (pagina - 1) * tamano_pagina
            pagina_actual = todas[inicio : inicio + tamano_pagina]
            return [_organizacion_de_orm(r) for r in pagina_actual], total

    def buscar_organizaciones_similares(self, nombre: str, pais: str, localidad: str) -> list[Organizacion]:
        """Detección de posibles duplicados: mismo nombre normalizado + país + localidad."""
        with self._session() as s:
            stmt = (
                select(OrganizacionORM)
                .options(joinedload(OrganizacionORM.prioridades))
                .where(
                    OrganizacionORM.nombre_normalizado == normalizar_texto(nombre),
                    OrganizacionORM.pais == pais,
                    OrganizacionORM.localidad == localidad,
                )
            )
            filas = s.execute(stmt).unique().scalars().all()
            return [_organizacion_de_orm(r) for r in filas]

    def contar_evaluaciones_organizacion(self, org_id: str) -> int:
        with self._session() as s:
            return len(list(s.execute(select(EvaluacionORM).where(EvaluacionORM.organizacion_id == org_id)).scalars()))

    def ultima_evaluacion_fecha(self, org_id: str) -> datetime | None:
        with self._session() as s:
            filas = s.execute(
                select(EvaluacionORM.creado_en).where(EvaluacionORM.organizacion_id == org_id).order_by(EvaluacionORM.creado_en.desc())
            ).first()
            return filas[0] if filas else None

    # --- Evaluaciones --------------------------------------------------------
    def crear_evaluacion(self, ev: Evaluacion) -> Evaluacion:
        with self._session() as s:
            row = EvaluacionORM(
                id=ev.id,
                organizacion_id=ev.organizacion_id,
                estado=ev.estado.value,
                resultado_json=_resultado_a_json(ev.resultado),
                contexto_json=json.dumps(ev.contexto) if ev.contexto else None,
                observaciones_validacion=ev.observaciones_validacion,
                creado_en=ev.creado_en,
                creado_por=ev.creado_por,
                procesado_en=ev.procesado_en,
                validado_en=ev.validado_en,
            )
            row.respuestas = [
                RespuestaORM(
                    id=f"{ev.id[:6]}-{r.capacidad_id}",
                    capacidad_id=r.capacidad_id,
                    nivel_actual=r.nivel_actual,
                    justificacion=r.justificacion,
                    evidencia=r.evidencia,
                    observacion=r.observacion,
                )
                for r in ev.respuestas
            ]
            row.objetivos = [
                ObjetivoORM(
                    id=f"{ev.id[:6]}-{o.capacidad_id}",
                    capacidad_id=o.capacidad_id,
                    nivel_objetivo=o.nivel_objetivo,
                    justificacion=o.justificacion,
                )
                for o in ev.objetivos
            ]
            s.add(row)
            s.commit()
            s.refresh(row)
            return _evaluacion_de_orm(row)

    def obtener_evaluacion(self, ev_id: str) -> Evaluacion | None:
        with self._session() as s:
            row = s.get(
                EvaluacionORM, ev_id, options=[joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos)]
            )
            return _evaluacion_de_orm(row) if row else None

    def guardar_respuestas_parciales(
        self,
        ev_id: str,
        respuestas: list[RespuestaRelevamiento],
        objetivos: list[ObjetivoMejora],
        usuario_id: str | None,
    ) -> Evaluacion:
        """Upsert de respuestas/objetivos por capacidad_id (guardado parcial, punto 7)."""
        with self._session() as s:
            row = s.get(EvaluacionORM, ev_id)
            if row is None:
                raise ValueError(f"Evaluación {ev_id} no encontrada")

            respuestas_por_cap = {r.capacidad_id: r for r in row.respuestas}
            for r in respuestas:
                existente = respuestas_por_cap.get(r.capacidad_id)
                if existente:
                    existente.nivel_actual = r.nivel_actual
                    existente.justificacion = r.justificacion
                    existente.evidencia = r.evidencia
                    existente.observacion = r.observacion
                else:
                    s.add(
                        RespuestaORM(
                            id=f"{ev_id[:6]}-{r.capacidad_id}",
                            evaluacion_id=ev_id,
                            capacidad_id=r.capacidad_id,
                            nivel_actual=r.nivel_actual,
                            justificacion=r.justificacion,
                            evidencia=r.evidencia,
                            observacion=r.observacion,
                        )
                    )

            objetivos_por_cap = {o.capacidad_id: o for o in row.objetivos}
            for o in objetivos:
                existente = objetivos_por_cap.get(o.capacidad_id)
                if existente:
                    existente.nivel_objetivo = o.nivel_objetivo
                    existente.justificacion = o.justificacion
                else:
                    s.add(
                        ObjetivoORM(
                            id=f"{ev_id[:6]}-{o.capacidad_id}",
                            evaluacion_id=ev_id,
                            capacidad_id=o.capacidad_id,
                            nivel_objetivo=o.nivel_objetivo,
                            justificacion=o.justificacion,
                        )
                    )

            if row.estado == EstadoEvaluacion.REGISTRO_INFORMACION.value:
                row.estado = EstadoEvaluacion.REGISTRO_INFORMACION.value  # sigue "Borrador" hasta finalizar
            row.actualizado_en = datetime.utcnow()
            row.actualizado_por = usuario_id
            s.commit()

            row = s.get(
                EvaluacionORM, ev_id, options=[joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos)]
            )
            return _evaluacion_de_orm(row)

    def guardar_resultado_evaluacion(self, ev: Evaluacion) -> Evaluacion:
        """Persiste el resultado producido por orchestrator.procesar_evaluacion (sin alterarlo)."""
        with self._session() as s:
            row = s.get(EvaluacionORM, ev.id)
            if row is None:
                raise ValueError(f"Evaluación {ev.id} no encontrada")
            row.estado = ev.estado.value
            row.resultado_json = _resultado_a_json(ev.resultado)
            row.contexto_json = json.dumps(ev.contexto) if ev.contexto else row.contexto_json
            row.procesado_en = ev.procesado_en
            row.actualizado_en = datetime.utcnow()
            row.actualizado_por = ev.actualizado_por
            s.commit()
            row = s.get(
                EvaluacionORM, ev.id, options=[joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos)]
            )
            return _evaluacion_de_orm(row)

    def guardar_ajustes_pesos(self, ev_id: str, ajustes: dict) -> Evaluacion:
        """Persiste los ajustes de nivel del consultor (Anexo B.9). No reprocesa
        la evaluación: eso lo hace el llamador (orchestrator.procesar_evaluacion)."""
        with self._session() as s:
            row = s.get(EvaluacionORM, ev_id)
            if row is None:
                raise ValueError(f"Evaluación {ev_id} no encontrada")
            row.ajustes_pesos_json = json.dumps(ajustes) if ajustes else None
            s.commit()
            row = s.get(
                EvaluacionORM, ev_id, options=[joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos)]
            )
            return _evaluacion_de_orm(row)

    def guardar_validacion_evaluacion(self, ev: Evaluacion) -> Evaluacion:
        with self._session() as s:
            row = s.get(EvaluacionORM, ev.id)
            if row is None:
                raise ValueError(f"Evaluación {ev.id} no encontrada")
            row.estado = ev.estado.value
            row.observaciones_validacion = ev.observaciones_validacion
            row.validado_en = ev.validado_en
            s.commit()
            row = s.get(
                EvaluacionORM, ev.id, options=[joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos)]
            )
            return _evaluacion_de_orm(row)

    def listar_evaluaciones(
        self,
        organizacion_id: str | None = None,
        estado: str | None = None,
        responsable: str | None = None,
        orden: str = "actualizado_en",
    ) -> list[Evaluacion]:
        with self._session() as s:
            stmt = select(EvaluacionORM).options(
                joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos)
            )
            if organizacion_id:
                stmt = stmt.where(EvaluacionORM.organizacion_id == organizacion_id)
            if estado:
                stmt = stmt.where(EvaluacionORM.estado == estado)
            if responsable:
                stmt = stmt.where(
                    (EvaluacionORM.creado_por == responsable) | (EvaluacionORM.actualizado_por == responsable)
                )
            filas = list(s.execute(stmt).unique().scalars().all())
            if orden == "actualizado_en":
                filas.sort(key=lambda r: r.actualizado_en or r.creado_en, reverse=True)
            return [_evaluacion_de_orm(r) for r in filas]

    def evaluacion_activa_de_organizacion(self, organizacion_id: str) -> Evaluacion | None:
        """Evita crear varias evaluaciones activas iguales (Borrador/En progreso) para la misma org."""
        from app.core.models import ESTADOS_EVALUACION_ACTIVOS

        with self._session() as s:
            stmt = (
                select(EvaluacionORM)
                .options(joinedload(EvaluacionORM.respuestas), joinedload(EvaluacionORM.objetivos))
                .where(EvaluacionORM.organizacion_id == organizacion_id, EvaluacionORM.estado.in_(ESTADOS_EVALUACION_ACTIVOS))
                .order_by(EvaluacionORM.creado_en.desc())
            )
            row = s.execute(stmt).unique().scalars().first()
            return _evaluacion_de_orm(row) if row else None

    # --- Documentos --------------------------------------------------------
    def crear_documento(self, doc: Documento) -> Documento:
        with self._session() as s:
            row = DocumentoORM(
                id=doc.id,
                organizacion_id=doc.organizacion_id,
                nombre_original=doc.nombre_original,
                nombre_archivo=doc.nombre_archivo,
                tipo_mime=doc.tipo_mime,
                tamano_bytes=doc.tamano_bytes,
                creado_por=doc.creado_por,
                creado_en=doc.creado_en,
            )
            s.add(row)
            s.commit()
            s.refresh(row)
            return _documento_de_orm(row)

    def listar_documentos(self, organizacion_id: str) -> list[Documento]:
        with self._session() as s:
            stmt = select(DocumentoORM).where(DocumentoORM.organizacion_id == organizacion_id).order_by(DocumentoORM.creado_en)
            filas = s.execute(stmt).scalars().all()
            return [_documento_de_orm(r) for r in filas]

    def obtener_documento(self, organizacion_id: str, documento_id: str) -> Documento | None:
        with self._session() as s:
            row = s.get(DocumentoORM, documento_id)
            if row is None or row.organizacion_id != organizacion_id:
                return None
            return _documento_de_orm(row)

    def eliminar_documento(self, organizacion_id: str, documento_id: str) -> bool:
        with self._session() as s:
            row = s.get(DocumentoORM, documento_id)
            if row is None or row.organizacion_id != organizacion_id:
                return False
            s.delete(row)
            s.commit()
            return True

    # --- Auditoría -----------------------------------------------------------
    def registrar_auditoria(self, evento: AuditEvent) -> None:
        with self._session() as s:
            s.add(
                AuditEventORM(
                    id=evento.id,
                    entidad=evento.entidad,
                    entidad_id=evento.entidad_id,
                    accion=evento.accion,
                    usuario_id=evento.usuario_id,
                    detalle=evento.detalle,
                    creado_en=evento.creado_en,
                )
            )
            s.commit()

    # --- Umbrales de configuración (apartado 4.8.3 / Anexo B.9) --------------
    def crear_parametro_configuracion(self, clave: str, valor: float, creado_por: str | None, nota: str | None) -> ParametroConfiguracion:
        """Versiona un nuevo valor: nunca sobrescribe el anterior (ver ParametroConfiguracionORM)."""
        parametro = ParametroConfiguracion(clave=clave, valor=valor, nota=nota, creado_por=creado_por)
        with self._session() as s:
            row = ParametroConfiguracionORM(
                id=parametro.id, clave=parametro.clave, valor=parametro.valor,
                nota=parametro.nota, creado_por=parametro.creado_por, creado_en=parametro.creado_en,
            )
            s.add(row)
            s.commit()
            s.refresh(row)
            return _parametro_de_orm(row)

    def obtener_umbrales_vigentes(self) -> dict[str, float]:
        """El valor vigente de cada umbral es el de su fila más reciente; si nunca
        se editó, se usa el valor por defecto del catálogo (app/core/configuracion.py)."""
        vigentes = umbrales_por_defecto()
        with self._session() as s:
            for clave in vigentes:
                row = (
                    s.execute(
                        select(ParametroConfiguracionORM)
                        .where(ParametroConfiguracionORM.clave == clave)
                        .order_by(ParametroConfiguracionORM.creado_en.desc())
                    )
                    .scalars()
                    .first()
                )
                if row is not None:
                    vigentes[clave] = row.valor
        return vigentes

    def historial_parametro(self, clave: str) -> list[ParametroConfiguracion]:
        with self._session() as s:
            filas = (
                s.execute(
                    select(ParametroConfiguracionORM)
                    .where(ParametroConfiguracionORM.clave == clave)
                    .order_by(ParametroConfiguracionORM.creado_en.desc())
                )
                .scalars()
                .all()
            )
            return [_parametro_de_orm(r) for r in filas]


store = SQLStore()
