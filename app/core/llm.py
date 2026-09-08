"""
Componente de inteligencia artificial (apartado 5.9).

Este módulo aísla el componente de IA como un servicio independiente
(RNF-12, "aislar el componente de inteligencia artificial como un servicio
independiente"), de modo que pueda sustituirse sin afectar al motor de
recomendación.

Se define una interfaz común (LLMClient) con dos implementaciones:

- MockLLMClient (por defecto): aplica una rúbrica determinística y
  documentada — NO hace llamadas de red ni requiere API key — y devuelve
  siempre el mismo resultado ante la misma entrada. Esto prioriza la
  reproducibilidad (RNF-10) discutida en el apartado 5.1.1 y permite ejecutar
  el prototipo sin costo ni configuración adicional.
- AnthropicLLMClient: llamadas reales a la API de Anthropic (Claude), usada
  únicamente para la capa de interpretación en lenguaje natural (RAG /
  explicaciones), nunca para el cálculo numérico del motor de recomendación,
  que permanece siempre determinístico (ver app/core/adequacy.py y
  app/core/engine.py).

El cliente a usar se selecciona por configuración (ver app/core/config.py).
"""
from __future__ import annotations

import os
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class ValoracionIA:
    nivel: str  # "Alto" | "Medio" | "Bajo"
    justificacion: str


class LLMClient(ABC):
    """Interfaz del componente de IA (5.9.1: enfoque híbrido)."""

    @abstractmethod
    def valorar_factor(
        self, factor: str, marco_nombre: str, contexto: dict, rubrica: str
    ) -> ValoracionIA:
        """Determina la valoración (Alto/Medio/Bajo) de un factor de adecuación
        para un marco, con su justificación (4.7 / 5.9.3)."""

    @abstractmethod
    def determinar_pesos(self, contexto: dict) -> tuple[dict[str, float], str]:
        """Determina la ponderación de los cinco factores de adecuación (4.8.1)
        y la justificación asociada. Debe devolver pesos que sumen 1.0."""

    @abstractmethod
    def generar_texto(self, prompt: str, contexto: dict) -> str:
        """Genera contenido explicativo en lenguaje natural (comparaciones,
        justificación de la recomendación, asistencia al roadmap, informe;
        Tabla 44)."""


class MockLLMClient(LLMClient):
    """
    Implementación determinística por defecto.

    No es un simulacro "aleatorio": aplica reglas explícitas y documentadas
    (una rúbrica estable, tal como exige el apartado 5.1.1 para mitigar el
    riesgo de reproducibilidad de RNF-10) y por lo tanto produce siempre el
    mismo resultado ante la misma entrada, igual que si se tratara de un LLM
    configurado en modo determinístico (temperatura 0).
    """

    def valorar_factor(
        self, factor: str, marco_nombre: str, contexto: dict, rubrica: str
    ) -> ValoracionIA:
        nivel = contexto.get("nivel_sugerido", "Medio")
        justificacion = (
            f"[Rúbrica determinística] Para el factor '{factor}' del marco "
            f"{marco_nombre} se aplicó la regla: {rubrica}. Con la información "
            f"de contexto disponible, el resultado de la regla es '{nivel}'."
        )
        return ValoracionIA(nivel=nivel, justificacion=justificacion)

    def determinar_pesos(self, contexto: dict) -> tuple[dict[str, float], str]:
        from app.core.weighting import pesos_por_regla  # import local: evita ciclo

        pesos, motivo = pesos_por_regla(contexto)
        justificacion = (
            "[Rúbrica determinística] La ponderación se determinó aplicando la "
            f"regla estable documentada para el contexto organizacional: {motivo}."
        )
        return pesos, justificacion

    def generar_texto(self, prompt: str, contexto: dict) -> str:
        # Texto plantilla, sin llamada a ningún modelo externo ni eco del
        # prompt (que está pensado para un LLM, no para mostrarse tal cual
        # en la interfaz): solo se usa, si está disponible, un dato simple
        # del contexto para que el texto no sea idéntico en cada tarjeta.
        detalle = contexto.get("capacidad") or contexto.get("organizacion")
        sujeto = f" para «{detalle}»" if detalle else ""
        return (
            f"[Redacción simulada{sujeto} — sin conexión a un LLM externo. "
            "Conectá ANTHROPIC_API_KEY para reemplazar este texto por una "
            "redacción real basada en el contexto de la evaluación.]"
        )


class AnthropicLLMClient(LLMClient):
    """
    Cliente real sobre la API de Anthropic, usado solo para la capa de
    interpretación/explicación en lenguaje natural (5.9.3). Las valoraciones
    y ponderaciones que efectivamente alimentan el cálculo del motor de
    recomendación (app/core/engine.py) permanecen gobernadas por reglas
    determinísticas (app/core/adequacy.py, app/core/weighting.py); este
    cliente solo interviene para redactar la justificación en lenguaje
    natural que acompaña a cada valoración, no para decidir el nivel.
    """

    def __init__(self, api_key: str | None = None, model: str = "claude-sonnet-4-5-20250929"):
        import anthropic

        self._client = anthropic.Anthropic(api_key=api_key or os.environ.get("ANTHROPIC_API_KEY"))
        self._model = model

    def valorar_factor(
        self, factor: str, marco_nombre: str, contexto: dict, rubrica: str
    ) -> ValoracionIA:
        # La valoración numérica se mantiene determinística (ver MockLLMClient /
        # app/core/adequacy.py); aquí solo se le pide al modelo que redacte la
        # justificación en lenguaje natural del nivel ya determinado por la regla.
        nivel = contexto.get("nivel_sugerido", "Medio")
        prompt = (
            f"Redactá en 2-3 oraciones, en español, la justificación de por qué "
            f"el marco {marco_nombre} obtiene una valoración '{nivel}' en el "
            f"factor de adecuación '{factor}', considerando esta regla aplicada: "
            f"{rubrica}. Y este contexto organizacional: {contexto}."
        )
        texto = self._llamar(prompt)
        return ValoracionIA(nivel=nivel, justificacion=texto)

    def determinar_pesos(self, contexto: dict) -> tuple[dict[str, float], str]:
        from app.core.weighting import pesos_por_regla

        pesos, motivo = pesos_por_regla(contexto)
        prompt = (
            "Redactá en 3-4 oraciones, en español, la justificación de la "
            f"siguiente ponderación de factores de adecuación: {pesos}, "
            f"determinada mediante la siguiente regla: {motivo}, para una "
            f"organización con este contexto: {contexto}."
        )
        texto = self._llamar(prompt)
        return pesos, texto

    def generar_texto(self, prompt: str, contexto: dict) -> str:
        return self._llamar(prompt)

    def _llamar(self, prompt: str) -> str:
        respuesta = self._client.messages.create(
            model=self._model,
            max_tokens=600,
            temperature=0,  # favorece la consistencia (RNF-10, 5.1.1)
            messages=[{"role": "user", "content": prompt}],
        )
        return "".join(block.text for block in respuesta.content if hasattr(block, "text"))


def build_llm_client() -> LLMClient:
    """Factory: decide qué cliente usar según configuración (RNF-12)."""
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if api_key:
        return AnthropicLLMClient(api_key=api_key)
    return MockLLMClient()
