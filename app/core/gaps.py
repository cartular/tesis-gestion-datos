"""
Diagnóstico y análisis de brechas (apartado 4.5 / 5.7.1).

Bj = EOj - EAj

Una capacidad "requiere atención" cuando Bj > 0. La prioridad de cada brecha
se deriva de su magnitud, en línea con la Tabla 20 (impacto, urgencia y
factibilidad se simplifican aquí a la magnitud de la brecha, que es el
criterio explícito y reproducible disponible en el prototipo).
"""
from app.core.models import Brecha, RespuestaRelevamiento, ObjetivoMejora


def calcular_brechas(
    respuestas: list[RespuestaRelevamiento],
    objetivos: list[ObjetivoMejora],
) -> list[Brecha]:
    objetivos_por_capacidad = {o.capacidad_id: o.nivel_objetivo for o in objetivos}
    brechas = []
    for r in respuestas:
        eo = objetivos_por_capacidad.get(r.capacidad_id)
        if eo is None:
            continue
        brechas.append(
            Brecha(
                capacidad_id=r.capacidad_id,
                estado_actual=r.nivel_actual,
                estado_objetivo=eo,
            )
        )
    return brechas


def prioridad_brecha(brecha: Brecha) -> str:
    """Deriva una prioridad cualitativa a partir de la magnitud de Bj."""
    if brecha.valor >= 3:
        return "alta"
    if brecha.valor >= 1:
        return "media"
    return "baja"


def capacidades_requeridas(brechas: list[Brecha]) -> list[Brecha]:
    """Filtra las brechas que efectivamente requieren atención (Bj > 0)."""
    return [b for b in brechas if b.requiere_atencion]
