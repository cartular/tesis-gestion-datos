"""
Factores de adecuación (apartado 4.7).

Se definen cinco factores: funcional, organizacional, técnica, normativa y
viabilidad de adopción. Cada uno se valora en la escala Alto/Medio/Bajo.

- La adecuación funcional se calcula de forma puramente determinística a
  partir de la matriz de cobertura y las brechas (no requiere IA: es un
  promedio ponderado de cobertura, reproducible por definición).
- Los cuatro factores restantes se determinan contrastando el perfil de
  adopción del marco (rúbrica estable, ver app/data/frameworks.py) con el
  contexto organizacional, mediante una regla explícita. El resultado de esa
  regla se pasa al componente de IA (app/core/llm.py) únicamente para que
  redacte la justificación en lenguaje natural — el nivel (Alto/Medio/Bajo)
  siempre lo determina la regla, nunca el modelo de lenguaje, en línea con
  la mitigación de RNF-10 descripta en el apartado 5.1.1.
"""
from __future__ import annotations

from app.core.llm import LLMClient
from app.core.models import (
    Brecha,
    NivelValoracion,
    Organizacion,
    ValoracionFactor,
    VersionMarco,
    NivelCobertura,
)
from app.data.frameworks import MATRIZ_COBERTURA


def _nivel_desde_promedio(promedio: float) -> NivelValoracion:
    if promedio >= 2.34:
        return NivelValoracion.ALTO
    if promedio >= 1.67:
        return NivelValoracion.MEDIO
    return NivelValoracion.BAJO


def valorar_funcional(
    marco_id: str, brechas_prioritarias: list[Brecha], matriz_cobertura: dict | None = None
) -> ValoracionFactor:
    """
    Promedio de cobertura (Alto=3..No contemplado=0) de las capacidades con
    brecha > 0, ponderado por la magnitud de cada brecha. Puramente
    determinístico (RF-09 / RNF-10).

    `matriz_cobertura` es la base de conocimiento vigente (apartado 5.7.2 /
    Anexo C.1: {capacidad_id: {marco_id: nivel}}); si no se pasa, se usa la
    matriz semilla de app/data/frameworks.py.
    """
    matriz_cobertura = matriz_cobertura if matriz_cobertura is not None else MATRIZ_COBERTURA
    if not brechas_prioritarias:
        return ValoracionFactor(
            factor="funcional",
            nivel=NivelValoracion.MEDIO,
            justificacion="No se identificaron brechas activas; se asigna una valoración neutra.",
            generado_por="regla",
        )

    total_peso = 0
    acumulado = 0.0
    detalle = []
    for b in brechas_prioritarias:
        cobertura = matriz_cobertura.get(b.capacidad_id, {}).get(marco_id, NivelCobertura.NO_CONTEMPLADO)
        peso = b.valor
        acumulado += cobertura.valor_numerico * peso
        total_peso += peso
        detalle.append(f"{b.capacidad_id}: cobertura {cobertura.value} (brecha={b.valor})")

    promedio = acumulado / total_peso if total_peso else 0
    # normalizar a escala 1-3 (la cobertura va de 0 a 3) antes de clasificar
    promedio_escala_valoracion = 1 + (promedio / 3) * 2 if promedio > 0 else 1
    nivel = _nivel_desde_promedio(promedio_escala_valoracion)
    justificacion = (
        "Cobertura ponderada por magnitud de brecha sobre las capacidades "
        f"prioritarias: {'; '.join(detalle)}. Promedio de cobertura: {promedio:.2f}/3."
    )
    return ValoracionFactor(factor="funcional", nivel=nivel, justificacion=justificacion, generado_por="regla")


def _regla_organizacional(perfil, organizacion: Organizacion) -> str:
    if perfil.aplicable_pyme or organizacion.tamano != "pequeña":
        if perfil.complejidad_adopcion == "alta" and organizacion.tamano == "pequeña":
            return "Bajo"
        if perfil.complejidad_adopcion == "baja":
            return "Alto"
        return "Medio" if perfil.complejidad_adopcion == "alta" else "Alto"
    return "Bajo"


def _regla_tecnica(perfil, organizacion: Organizacion) -> str:
    nivel_entorno = {"basico": 1, "intermedio": 2, "avanzado": 3}.get(organizacion.entorno_tecnologico, 2)
    exigencia = {"baja": 1, "media": 2, "alta": 3}.get(perfil.dependencia_tecnologica, 2)
    diferencia = nivel_entorno - exigencia
    if diferencia >= 0:
        return "Alto"
    if diferencia == -1:
        return "Medio"
    return "Bajo"


def _regla_normativa(perfil, organizacion: Organizacion) -> str:
    nivel_reg = {"bajo": 1, "medio": 2, "alto": 3}.get(organizacion.nivel_regulacion, 2)
    foco = {"bajo": 1, "medio": 2, "alto": 3}.get(perfil.foco_normativo, 2)
    if nivel_reg <= 1:
        return "Medio"  # baja exigencia normativa: el factor pesa poco, se mantiene neutro
    if foco >= nivel_reg:
        return "Alto"
    if foco == nivel_reg - 1:
        return "Medio"
    return "Bajo"


def _regla_viabilidad(perfil, organizacion: Organizacion) -> str:
    esfuerzo = {"bajo": 1, "medio": 2, "alto": 3}.get(perfil.esfuerzo_recursos, 2)
    capacidad_org = {"pequeña": 1, "mediana": 2, "grande": 3}.get(organizacion.tamano, 2)
    if capacidad_org >= esfuerzo:
        return "Alto"
    if capacidad_org == esfuerzo - 1:
        return "Medio"
    return "Bajo"


_REGLAS = {
    "organizacional": (
        _regla_organizacional,
        "compatibilidad entre la complejidad de adopción del marco y el tamaño de la organización",
    ),
    "tecnica": (
        _regla_tecnica,
        "comparación entre el nivel de dependencia tecnológica del marco y el entorno tecnológico declarado",
    ),
    "normativa": (
        _regla_normativa,
        "comparación entre el foco normativo del marco y el nivel de regulación de la organización",
    ),
    "viabilidad": (
        _regla_viabilidad,
        "comparación entre el esfuerzo de recursos exigido por el marco y el tamaño/capacidad de la organización",
    ),
}


def valorar_factor_contextual(
    factor: str, version: VersionMarco, marco_nombre: str, organizacion: Organizacion, llm_client: LLMClient
) -> ValoracionFactor:
    regla_fn, descripcion_regla = _REGLAS[factor]
    nivel_sugerido = regla_fn(version.perfil_adopcion, organizacion)
    contexto = {
        "nivel_sugerido": nivel_sugerido,
        "tamano": organizacion.tamano,
        "sector": organizacion.sector,
        "nivel_regulacion": organizacion.nivel_regulacion,
        "entorno_tecnologico": organizacion.entorno_tecnologico,
    }
    resultado_ia = llm_client.valorar_factor(factor, marco_nombre, contexto, descripcion_regla)
    return ValoracionFactor(
        factor=factor,
        nivel=NivelValoracion(resultado_ia.nivel),
        justificacion=resultado_ia.justificacion,
        generado_por="ia",
    )


def valorar_todos_los_factores(
    version: VersionMarco,
    marco_id: str,
    marco_nombre: str,
    brechas_prioritarias: list[Brecha],
    organizacion: Organizacion,
    llm_client: LLMClient,
    matriz_cobertura: dict | None = None,
) -> list[ValoracionFactor]:
    valoraciones = [valorar_funcional(marco_id, brechas_prioritarias, matriz_cobertura)]
    for factor in ("organizacional", "tecnica", "normativa", "viabilidad"):
        valoraciones.append(
            valorar_factor_contextual(factor, version, marco_nombre, organizacion, llm_client)
        )
    return valoraciones
