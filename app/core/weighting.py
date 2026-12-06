"""
Ponderación de los factores de adecuación (apartado 4.8.1 y Anexo B.9).

Corrección aplicada a partir de la Observación 2 del tribunal: los pesos ya
no se "proponen" de manera libre, sino que se obtienen siempre con el mismo
procedimiento de tres pasos documentado en 4.8.1 y detallado en el Anexo B.9
(Tabla B.29):

    Paso 1. Punto de partida neutro: los cinco factores arrancan en el nivel
            de importancia 2 (pesos iguales, 0,20 cada uno).
    Paso 2. Ajuste según el contexto: una regla por factor sube su nivel a 3
            o lo baja a 1 a partir de datos concretos del relevamiento
            (Tabla B.29). La adecuación funcional nunca desciende del nivel 2.
    Paso 3. Normalización: Pᵢ = Iᵢ / Σ Iⱼ, de modo que Σ Pᵢ = 1 siempre.

El consultor puede ajustar el NIVEL de un factor (no el peso de manera
directa) cuando disponga de información que las reglas no contemplan; en ese
caso la justificación es obligatoria y la herramienta conserva tanto el
nivel obtenido por regla como el nivel ajustado (trazabilidad).

El componente de inteligencia artificial no interviene en nada de lo
anterior (ver app/core/llm.py): su participación se limita a redactar, en
lenguaje natural, la explicación de los valores ya calculados acá.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from app.core.configuracion import umbrales_por_defecto
from app.core.gaps import prioridad_brecha
from app.core.models import Brecha, FACTORES_ADECUACION, Organizacion

NIVEL_MIN = 1
NIVEL_MAX = 3
NIVEL_NEUTRO = 2


@dataclass
class DetalleFactor:
    factor: str
    nivel_regla: int           # nivel que arroja la Tabla B.29 (paso 2)
    nivel_final: int           # nivel efectivamente usado para ponderar (post-ajuste)
    dato: str                  # dato del relevamiento utilizado por la regla
    regla: str                 # explicación de la regla aplicada
    parcial: bool              # True si el dato no pudo relevarse (conserva nivel 2)
    ajustado: bool              # True si el consultor modificó el nivel de regla
    justificacion_consultor: Optional[str] = None
    peso: float = 0.0


def _resultado(nivel: int, dato: str, regla: str, parcial: bool = False) -> tuple[int, str, str, bool]:
    return nivel, dato, regla, parcial


def _regla_funcional(brechas: list[Brecha], umbrales: dict[str, float]) -> tuple[int, str, str, bool]:
    dato = "Brechas y prioridades"
    if not brechas:
        return _resultado(NIVEL_NEUTRO, dato, "No se relevaron brechas para esta evaluación.", parcial=True)

    pct_umbral = umbrales["funcional_pct_capacidades_brecha"]
    hay_prioridad_alta_con_brecha = any(prioridad_brecha(b) == "alta" for b in brechas)
    total = len(brechas)
    con_brecha_2_o_mas = sum(1 for b in brechas if b.valor >= 2)
    cumple_umbral_pct = (con_brecha_2_o_mas / total) >= pct_umbral

    if hay_prioridad_alta_con_brecha:
        return _resultado(
            3, dato,
            "Al menos una capacidad de prioridad alta presenta una brecha B ≥ 2.",
        )
    if cumple_umbral_pct:
        return _resultado(
            3, dato,
            f"El {round(100 * con_brecha_2_o_mas / total)} % de las capacidades evaluadas "
            f"presenta una brecha B ≥ 2 (umbral configurado: {round(pct_umbral * 100)} % o más).",
        )
    return _resultado(
        NIVEL_NEUTRO, dato,
        "No se cumplieron las condiciones de nivel 3. La adecuación funcional no "
        "desciende del nivel 2: cubrir las capacidades requeridas es el motivo mismo de la selección.",
    )


def _regla_organizacional(org: Organizacion) -> tuple[int, str, str, bool]:
    dato = "Colaboradores, sedes y países"
    personas, sedes, multipais = org.cantidad_personas, org.cantidad_sedes, org.opera_en_mas_de_un_pais
    if personas is None or sedes is None or multipais is None:
        return _resultado(NIVEL_NEUTRO, dato, "No se relevó la cantidad de colaboradores, sedes o países.", parcial=True)

    if personas >= 250 or multipais:
        motivo = "250 colaboradores o más." if personas >= 250 else "Operaciones en más de un país."
        return _resultado(3, dato, motivo)
    if personas < 50 and sedes == 1:
        return _resultado(1, dato, "Menos de 50 colaboradores y una única sede.")
    return _resultado(NIVEL_NEUTRO, dato, "No se cumplieron las condiciones de nivel 3 ni de nivel 1.")


def _regla_tecnica(org: Organizacion, umbrales: dict[str, float]) -> tuple[int, str, str, bool]:
    dato = "Entorno tecnológico"
    sistemas, automatizados = org.cantidad_sistemas_criticos, org.intercambios_automatizados
    if sistemas is None or automatizados is None:
        return _resultado(NIVEL_NEUTRO, dato, "No se relevó la cantidad de sistemas críticos ni el grado de automatización.", parcial=True)

    nivel_bajo = umbrales["tecnica_sistemas_nivel_bajo"]
    nivel_alto = umbrales["tecnica_sistemas_nivel_alto"]
    heredados_y_nube = bool(org.conviven_sistemas_heredados_y_nube)
    if sistemas > nivel_alto or not automatizados or heredados_y_nube:
        if sistemas > nivel_alto:
            motivo = f"Más de {int(nivel_alto)} sistemas almacenan datos críticos."
        elif not automatizados:
            motivo = "Más de la mitad de los intercambios entre sistemas se realiza de forma manual."
        else:
            motivo = "Conviven sistemas heredados con plataformas en la nube."
        return _resultado(3, dato, motivo)
    if sistemas <= nivel_bajo and automatizados:
        return _resultado(
            1, dato,
            f"Hasta {int(nivel_bajo)} sistemas almacenan datos críticos y los intercambios entre ellos están automatizados.",
        )
    return _resultado(NIVEL_NEUTRO, dato, "No se cumplieron las condiciones de nivel 3 ni de nivel 1.")


def _regla_normativa(org: Organizacion) -> tuple[int, str, str, bool]:
    dato = "Nivel de regulación"
    audita, certificacion, sensibles = org.organismo_control_audita, org.certificacion_exigida, org.trata_datos_sensibles
    if audita is None or certificacion is None or sensibles is None:
        return _resultado(NIVEL_NEUTRO, dato, "No se relevó el nivel de regulación aplicable.", parcial=True)

    if audita or certificacion:
        motivo = (
            "Un organismo de control tiene facultad de auditar o sancionar la gestión de la información."
            if audita else "Una certificación es exigida por ley, regulador o contrato."
        )
        return _resultado(3, dato, motivo)
    if not audita and not certificacion and not sensibles:
        return _resultado(
            1, dato,
            "Solo aplica la normativa general de protección de datos (Ley N.º 25.326); "
            "no se tratan datos sensibles y no se exige certificación.",
        )
    return _resultado(NIVEL_NEUTRO, dato, "No se cumplieron las condiciones de nivel 3 ni de nivel 1.")


def _regla_viabilidad(org: Organizacion) -> tuple[int, str, str, bool]:
    dato = "Personal y presupuesto"
    personal, presupuesto = org.personal_gestion_datos, org.presupuesto_asignado
    if personal is None or presupuesto is None:
        return _resultado(NIVEL_NEUTRO, dato, "No se relevó el personal ni el presupuesto asignado a la gestión de datos.", parcial=True)

    if personal == 0 or not presupuesto:
        motivo = "No hay personal asignado a la gestión de datos." if personal == 0 else "No hay presupuesto asignado a la iniciativa."
        return _resultado(3, dato, motivo)
    if personal >= 2 and presupuesto:
        return _resultado(1, dato, "Equipo de dos o más personas dedicadas a la gestión de datos y presupuesto específico asignado.")
    return _resultado(NIVEL_NEUTRO, dato, "No se cumplieron las condiciones de nivel 3 ni de nivel 1.")


_REGLAS = {
    "funcional": lambda brechas, org, umbrales: _regla_funcional(brechas, umbrales),
    "organizacional": lambda brechas, org, umbrales: _regla_organizacional(org),
    "tecnica": lambda brechas, org, umbrales: _regla_tecnica(org, umbrales),
    "normativa": lambda brechas, org, umbrales: _regla_normativa(org),
    "viabilidad": lambda brechas, org, umbrales: _regla_viabilidad(org),
}


def niveles_por_regla(
    brechas: list[Brecha],
    organizacion: Organizacion,
    umbrales: dict[str, float] | None = None,
) -> dict[str, DetalleFactor]:
    """
    Paso 2: aplica la Tabla B.29 a cada factor. No aplica ajustes del consultor
    ni normaliza. `umbrales` son los valores vigentes de los parámetros
    configurables del apartado 4.8.3 / Anexo B.9 (ver app/core/configuracion.py);
    si no se pasan, se usan los valores por defecto del catálogo (así
    `calcular_pesos` sigue siendo utilizable sin depender de la base de datos,
    p. ej. en los tests del núcleo de dominio).
    """
    umbrales = umbrales if umbrales is not None else umbrales_por_defecto()
    detalle: dict[str, DetalleFactor] = {}
    for factor in FACTORES_ADECUACION:
        nivel, dato, regla, parcial = _REGLAS[factor](brechas, organizacion, umbrales)
        detalle[factor] = DetalleFactor(
            factor=factor, nivel_regla=nivel, nivel_final=nivel,
            dato=dato, regla=regla, parcial=parcial, ajustado=False,
        )
    return detalle


def aplicar_ajustes(detalle: dict[str, DetalleFactor], ajustes: dict[str, dict] | None) -> dict[str, DetalleFactor]:
    """
    Aplica los ajustes de nivel del consultor (justificación obligatoria).
    `ajustes` tiene la forma {factor: {"nivel": int, "justificacion": str}}.
    No modifica `nivel_regla` (se conserva para trazabilidad).
    """
    if not ajustes:
        return detalle
    for factor, ajuste in ajustes.items():
        if factor not in detalle:
            raise ValueError(f"factor desconocido: {factor}")
        nivel = ajuste.get("nivel")
        justificacion = (ajuste.get("justificacion") or "").strip()
        if nivel not in (1, 2, 3):
            raise ValueError(f"el nivel de '{factor}' debe ser 1, 2 o 3")
        if factor == "funcional" and nivel < NIVEL_NEUTRO:
            raise ValueError("la adecuación funcional no puede ajustarse por debajo del nivel 2")
        if not justificacion:
            raise ValueError(f"el ajuste del nivel de '{factor}' requiere una justificación")
        d = detalle[factor]
        detalle[factor] = DetalleFactor(
            factor=factor, nivel_regla=d.nivel_regla, nivel_final=nivel,
            dato=d.dato, regla=d.regla, parcial=d.parcial,
            ajustado=(nivel != d.nivel_regla), justificacion_consultor=justificacion,
        )
    return detalle


def pesos_desde_niveles(detalle: dict[str, DetalleFactor]) -> dict[str, DetalleFactor]:
    """Paso 3: Pᵢ = Iᵢ / Σ Iⱼ. Usa fracciones exactas; el redondeo es solo de presentación."""
    total = sum(d.nivel_final for d in detalle.values())
    for factor, d in detalle.items():
        d.peso = d.nivel_final / total
    return detalle


def calcular_pesos(
    brechas: list[Brecha],
    organizacion: Organizacion,
    ajustes: dict[str, dict] | None = None,
    umbrales: dict[str, float] | None = None,
) -> tuple[dict[str, float], dict[str, DetalleFactor]]:
    """Punto de entrada único: aplica los tres pasos del apartado 4.8.1 y devuelve
    (pesos, detalle) donde `detalle` trae, por factor, el nivel de regla, el nivel
    final, el dato y la regla utilizados (para mostrárselo al consultor)."""
    detalle = niveles_por_regla(brechas, organizacion, umbrales)
    detalle = aplicar_ajustes(detalle, ajustes)
    detalle = pesos_desde_niveles(detalle)
    pesos = {factor: d.peso for factor, d in detalle.items()}
    return pesos, detalle


def pesos_a_porcentajes_enteros(pesos: dict[str, float]) -> dict[str, int]:
    """Redondea los pesos a enteros de presentación (%) garantizando que la
    suma dé siempre 100 (método del resto mayor), en vez de redondear cada
    uno por separado: eso puede dar 99 o 101 por efecto del redondeo
    individual, aunque Σ pesos = 1 exactamente."""
    piso = {factor: int(peso * 100) for factor, peso in pesos.items()}
    faltan = 100 - sum(piso.values())
    por_resto = sorted(pesos.keys(), key=lambda f: (pesos[f] * 100) - piso[f], reverse=True)
    for factor in por_resto[:faltan]:
        piso[factor] += 1
    return piso
