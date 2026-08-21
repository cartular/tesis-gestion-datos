"""
Ponderación de los factores de adecuación (apartado 4.8.1).

∑ Pᵢ = 100 % (i = 1 … n)

La determinación de los pesos la realiza "la IA" (RF-22), pero para que el
resultado sea reproducible (RNF-10) esa determinación se implementa como una
regla estable y documentada -no una generación libre- que el componente de
IA (app/core/llm.py) redacta y justifica. Esta función es esa regla.
"""
from app.core.models import Organizacion, FACTORES_ADECUACION

# Pesos base: reflejan que, en ausencia de otra información, la adecuación
# funcional (cobertura de las capacidades requeridas) es el factor de mayor
# peso relativo, seguida de la viabilidad de adopción.
_PESOS_BASE = {
    "funcional": 0.35,
    "organizacional": 0.20,
    "tecnica": 0.15,
    "normativa": 0.15,
    "viabilidad": 0.15,
}


def pesos_por_regla(contexto: dict) -> tuple[dict[str, float], str]:
    """
    Ajusta los pesos base según el contexto organizacional:

    - Nivel de regulación alto -> incrementa el peso de 'normativa'.
    - Entorno tecnológico avanzado -> incrementa el peso de 'tecnica'.
    - Organización pequeña -> incrementa el peso de 'viabilidad'
      (los recursos disponibles condicionan más la decisión).

    El excedente/déficit se compensa proporcionalmente sobre los demás
    factores, de manera que la suma se mantenga siempre en 1.0.
    """
    pesos = dict(_PESOS_BASE)
    motivos = []

    nivel_regulacion = contexto.get("nivel_regulacion", "medio")
    entorno_tecnologico = contexto.get("entorno_tecnologico", "intermedio")
    tamano = contexto.get("tamano", "mediana")

    ajustes = {}
    if nivel_regulacion == "alto":
        ajustes["normativa"] = ajustes.get("normativa", 0) + 0.10
        motivos.append("nivel de regulación alto -> +0.10 a 'normativa'")
    elif nivel_regulacion == "bajo":
        ajustes["normativa"] = ajustes.get("normativa", 0) - 0.05
        motivos.append("nivel de regulación bajo -> -0.05 a 'normativa'")

    if entorno_tecnologico == "avanzado":
        ajustes["tecnica"] = ajustes.get("tecnica", 0) + 0.05
        motivos.append("entorno tecnológico avanzado -> +0.05 a 'tecnica'")
    elif entorno_tecnologico == "basico":
        ajustes["tecnica"] = ajustes.get("tecnica", 0) - 0.05
        motivos.append("entorno tecnológico básico -> -0.05 a 'tecnica'")

    if tamano == "pequeña":
        ajustes["viabilidad"] = ajustes.get("viabilidad", 0) + 0.10
        motivos.append("organización pequeña -> +0.10 a 'viabilidad'")
    elif tamano == "grande":
        ajustes["organizacional"] = ajustes.get("organizacional", 0) + 0.05
        motivos.append("organización grande -> +0.05 a 'organizacional'")

    for factor, delta in ajustes.items():
        pesos[factor] = max(0.05, pesos[factor] + delta)

    # Renormalizar para que sumen exactamente 1.0
    total = sum(pesos.values())
    pesos = {k: round(v / total, 4) for k, v in pesos.items()}
    # Corregir el residuo de redondeo en el último factor
    residuo = round(1.0 - sum(pesos.values()), 4)
    if residuo != 0:
        pesos["funcional"] = round(pesos["funcional"] + residuo, 4)

    motivo_texto = "; ".join(motivos) if motivos else "sin ajustes respecto de los pesos base"
    return pesos, motivo_texto


def contexto_ponderacion(organizacion: Organizacion) -> dict:
    return {
        "sector": organizacion.sector,
        "tamano": organizacion.tamano,
        "nivel_regulacion": organizacion.nivel_regulacion,
        "entorno_tecnologico": organizacion.entorno_tecnologico,
        "prioridades_estrategicas": organizacion.prioridades_estrategicas,
    }
