"""
Umbrales configurables del motor (apartado 4.8.3 y Anexo B.9, Tabla B.30).

La Tabla B.30 distingue, para cada umbral de las reglas de ponderación, su
origen: algunos se apoyan en una referencia externa fija (p. ej. los 50/250
colaboradores de la clasificación de PyME de la Comisión Europea) o en una
escala estructural del propio modelo, y esos permanecen fijos en el código.
Otros están explícitamente marcados como "Convención explícita" o
"Convención de diseño, configurable": son los que este módulo expone como
parámetros editables, junto con el umbral de proximidad del apartado 4.8.3
("Este valor es configurable en la herramienta").

Este módulo es puro (sin dependencia de la base de datos): define el
catálogo y los valores por defecto, usados tal cual por el motor
(app/core/weighting.py, app/core/engine.py) cuando no se le pasa un
conjunto de valores vigentes. La resolución de los valores efectivamente
vigentes —que pueden haber sido editados por un administrador y se
conservan versionados— vive en app/db/repository.py (capa de persistencia),
no acá, para que el núcleo de dominio siga sin depender de la base de datos.
"""
from __future__ import annotations

UMBRALES_CATALOGO: dict[str, dict] = {
    "umbral_proximidad": {
        "default": 0.15,
        "minimo": 0.0,
        "maximo": 2.0,
        "label": "Umbral de proximidad (δ)",
        "apartado": "4.8.3",
        "descripcion": (
            "Diferencia máxima entre los niveles de adecuación de los dos primeros "
            "puestos del ranking para no considerarlos equivalentes y activar el "
            "análisis de complementariedad (individual vs. combinada)."
        ),
    },
    "funcional_pct_capacidades_brecha": {
        "default": 0.5,
        "minimo": 0.01,
        "maximo": 1.0,
        "label": "Porcentaje de capacidades con brecha (factor funcional)",
        "apartado": "Anexo B.9 (Tabla B.29 / B.30)",
        "descripcion": (
            "Proporción mínima de capacidades evaluadas con brecha B ≥ 2 que eleva "
            "a nivel 3 el factor de adecuación funcional."
        ),
    },
    "tecnica_sistemas_nivel_bajo": {
        "default": 3,
        "minimo": 0,
        "maximo": 1000,
        "label": "Sistemas críticos — umbral de nivel 1 (factor técnico)",
        "apartado": "Anexo B.9 (Tabla B.29 / B.30)",
        "descripcion": (
            "Cantidad máxima de sistemas que almacenan datos críticos, con "
            "intercambios automatizados entre ellos, para asignar nivel 1 al "
            "factor de adecuación técnica."
        ),
    },
    "tecnica_sistemas_nivel_alto": {
        "default": 10,
        "minimo": 1,
        "maximo": 10000,
        "label": "Sistemas críticos — umbral de nivel 3 (factor técnico)",
        "apartado": "Anexo B.9 (Tabla B.29 / B.30)",
        "descripcion": (
            "Cantidad de sistemas que almacenan datos críticos a partir de la cual "
            "el factor de adecuación técnica sube a nivel 3."
        ),
    },
}


def umbrales_por_defecto() -> dict[str, float]:
    return {clave: meta["default"] for clave, meta in UMBRALES_CATALOGO.items()}


def validar_valor(clave: str, valor: float, umbrales_actuales: dict[str, float] | None = None) -> None:
    """
    Valida un nuevo valor antes de versionarlo (ver SQLStore.crear_parametro_configuracion).
    `umbrales_actuales` permite validar la consistencia entre el nuevo valor y los
    demás umbrales vigentes (p. ej. que el de nivel 1 siga siendo menor al de nivel 3).
    """
    if clave not in UMBRALES_CATALOGO:
        raise ValueError(f"parámetro de configuración desconocido: {clave}")
    meta = UMBRALES_CATALOGO[clave]
    if not (meta["minimo"] <= valor <= meta["maximo"]):
        raise ValueError(f"'{meta['label']}' debe estar entre {meta['minimo']} y {meta['maximo']}")

    umbrales_actuales = umbrales_actuales or umbrales_por_defecto()
    if clave == "tecnica_sistemas_nivel_bajo" and valor >= umbrales_actuales["tecnica_sistemas_nivel_alto"]:
        raise ValueError("el umbral de nivel 1 (técnica) debe ser menor al umbral de nivel 3 vigente")
    if clave == "tecnica_sistemas_nivel_alto" and valor <= umbrales_actuales["tecnica_sistemas_nivel_bajo"]:
        raise ValueError("el umbral de nivel 3 (técnica) debe ser mayor al umbral de nivel 1 vigente")
