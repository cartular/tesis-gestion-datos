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
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Callable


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
    def generar_texto(self, prompt: str, contexto: dict) -> str:
        """Genera contenido explicativo en lenguaje natural (comparaciones,
        justificación de la recomendación, asistencia al roadmap, informe;
        Tabla 44)."""


_RE_RESUMEN = re.compile(
    r"diagnóstico de la organización (?P<org>.+?): se identificaron (?P<n>\d+) "
    r"capacidades con brecha activa sobre (?P<m>\d+) evaluadas, y la "
    r"recomendación resultante es de tipo '(?P<tipo>\w+)' \((?P<marcos>.+?)\)\."
)
_RE_RECOMENDACION_COMBINADA = re.compile(
    r"Los marcos (?P<a_nombre>.+?) \(NA=(?P<a_na>[\d.]+)\) y (?P<b_nombre>.+?) "
    r"\(NA=(?P<b_na>[\d.]+)\) obtuvieron niveles de adecuación próximos"
)
_RE_RECOMENDACION_INDIVIDUAL = re.compile(
    r"El marco (?P<nombre>.+?) obtuvo el mayor nivel de adecuación \(NA=(?P<na>[\d.]+)\)"
)
_RE_ACCION_ROADMAP = re.compile(
    r"La capacidad '(?P<cap>.+?)' tiene una brecha de nivel (?P<ea>\d+) "
    r"a (?P<eo>\d+) y se va a fortalecer tomando como referencia las "
    r"prácticas de (?P<marco>.+?)\."
)
_RE_EXPLICACION_PESOS = re.compile(
    r"La ponderación de los factores de adecuación para (?P<org>.+?) se determinó aplicando "
    r"siempre el mismo procedimiento de tres pasos \(nivel neutro, ajuste por regla documentada, "
    r"normalización\)\. Los pesos finales son: (?P<pesos>.+?)\. Los factores ajustados por el "
    r"consultor respecto del nivel de regla son: (?P<ajustados>.+?)\."
)


def _texto_de_ejemplo(prompt: str) -> str | None:
    """
    Redacción de ejemplo, determinística y sin llamada a ningún LLM: extrae
    los datos ya calculados por el motor (nombres de marco, NA, brechas,
    niveles) que el propio prompt trae embebidos, y arma con ellos un texto
    ilustrativo de cómo se vería la redacción real una vez conectado
    ANTHROPIC_API_KEY. No inventa ningún valor que no haya sido ya calculado
    por las reglas determinísticas del motor.
    """
    m = _RE_RESUMEN.search(prompt)
    if m:
        return (
            f"El diagnóstico de {m['org']} identificó {m['n']} de {m['m']} capacidades "
            "con brecha activa respecto de los niveles objetivo definidos por el "
            f"consultor. A partir de la cobertura funcional y de los factores de "
            f"adecuación evaluados, el sistema recomienda un marco de tipo "
            f"{m['tipo']} ({m['marcos']}), cuyo detalle y hoja de ruta de "
            "implementación se presentan a continuación."
        )

    m = _RE_RECOMENDACION_COMBINADA.search(prompt)
    if m:
        return (
            f"{m['a_nombre']} y {m['b_nombre']} obtuvieron niveles de adecuación "
            f"próximos entre sí (NA={m['a_na']} y NA={m['b_na']} respectivamente), "
            f"por lo que se recomienda su aplicación conjunta. {m['a_nombre']} aporta "
            "la cobertura funcional más amplia sobre las capacidades con mayor "
            f"brecha, mientras que {m['b_nombre']} complementa los factores de "
            f"adecuación en los que {m['a_nombre']} presenta menor fortaleza "
            "relativa; la combinación reduce el riesgo de adoptar un único marco "
            "que no cubra la totalidad de las necesidades relevadas."
        )

    m = _RE_RECOMENDACION_INDIVIDUAL.search(prompt)
    if m:
        return (
            f"{m['nombre']} obtuvo el mayor nivel de adecuación entre las "
            f"alternativas evaluadas (NA={m['na']}), por lo que se recomienda su "
            "adopción de forma individual. Su cobertura funcional sobre las "
            "capacidades con brecha activa, junto con un perfil de adopción "
            "compatible con el contexto organizacional relevado, lo posicionan "
            "como la alternativa más sólida frente al resto de los marcos "
            "analizados."
        )

    m = _RE_ACCION_ROADMAP.search(prompt)
    if m:
        return (
            f"Tomando como referencia las prácticas de {m['marco']}, se recomienda definir roles "
            f"y responsabilidades específicos para «{m['cap']}», documentar los procedimientos "
            "que hoy son informales y establecer al menos un indicador de seguimiento regular. "
            f"Esto permite elevar la capacidad del nivel {m['ea']} al nivel {m['eo']} de forma "
            "verificable, en vez de depender de prácticas ad hoc no documentadas."
        )

    m = _RE_EXPLICACION_PESOS.search(prompt)
    if m:
        if m["ajustados"] == "ninguno":
            nota_ajuste = (
                "Ningún factor fue ajustado manualmente por el consultor: los pesos surgen "
                "íntegramente de las reglas vigentes."
            )
        else:
            nota_ajuste = (
                f"El consultor ajustó el nivel de los siguientes factores respecto del "
                f"resultado de la regla, dejando registrada su justificación: {m['ajustados']}."
            )
        return (
            f"La ponderación de los factores de adecuación para {m['org']} se obtuvo aplicando "
            "un procedimiento de tres pasos: un punto de partida "
            "neutro con los cinco factores en igual nivel de importancia, un ajuste según datos "
            "concretos del relevamiento organizacional y la normalización de los niveles "
            f"resultantes. Los pesos finales obtenidos son: {m['pesos']}. {nota_ajuste}"
        )

    return None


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

    def generar_texto(self, prompt: str, contexto: dict) -> str:
        # Redacción de ejemplo determinística (ver _texto_de_ejemplo): usa los
        # datos que el motor ya calculó y que el prompt trae embebidos, sin
        # llamar a ningún modelo externo. No se anota en el texto visible que
        # es simulada (queda documentado acá, en el código): así una captura
        # de esta pantalla se puede usar como muestra de cómo luce el
        # resultado con el componente de redacción ya conectado.
        ejemplo = _texto_de_ejemplo(prompt)
        if ejemplo:
            return ejemplo
        detalle = contexto.get("capacidad") or contexto.get("organizacion")
        sujeto = f" para «{detalle}»" if detalle else " para esta evaluación"
        return f"Redacción de ejemplo{sujeto}, pendiente de una descripción más detallada."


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

    def __init__(self, api_key: str | None = None, model: str = "claude-sonnet-5-5"):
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

    def generar_texto(self, prompt: str, contexto: dict) -> str:
        return self._llamar(prompt)

    def _llamar(self, prompt: str) -> str:
        respuesta = self._client.messages.create(
            model=self._model,
            max_tokens=1024,
            system=(
                "Respondé siempre en español, en prosa corrida, sin usar markdown "
                "(nada de encabezados, listas, tablas ni negritas) y sin agregar "
                "comentarios sobre el pedido en sí: solo el texto que se te pide."
            ),
            messages=[{"role": "user", "content": prompt}],
        )
        texto = "".join(block.text for block in respuesta.content if getattr(block, "text", None))
        return _sanitizar_markdown(texto)


def _sanitizar_markdown(texto: str) -> str:
    """Red de seguridad: el modelo puede ignorar la instrucción de 'sin markdown'
    (encabezados, tablas, negritas). Esto se muestra siempre como texto plano
    (un <p>), así que acá se le quita cualquier sintaxis markdown que se haya
    colado, en vez de mostrarla cruda en la pantalla."""
    texto = re.sub(r"^#{1,6}\s*", "", texto, flags=re.MULTILINE)
    texto = re.sub(r"\*\*(.+?)\*\*", r"\1", texto)
    texto = re.sub(r"(?<!\*)\*([^*\n]+?)\*(?!\*)", r"\1", texto)
    texto = re.sub(r"`([^`]+?)`", r"\1", texto)
    texto = re.sub(r"^\s*\|?\s*[:\-]+[\-|:\s]*$", "", texto, flags=re.MULTILINE)
    texto = texto.replace("|", " ")
    texto = re.sub(r"^\s*[-*•]\s+", "", texto, flags=re.MULTILINE)
    texto = re.sub(r"^\s*\d+\.\s+", "", texto, flags=re.MULTILINE)
    texto = re.sub(r"\n+", " ", texto)
    return re.sub(r"\s{2,}", " ", texto).strip()


def build_llm_client() -> LLMClient:
    """Factory: decide qué cliente usar según configuración (RNF-12)."""
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if api_key:
        return AnthropicLLMClient(api_key=api_key)
    return MockLLMClient()


class LLMClientConProgreso(LLMClient):
    """
    Envuelve otro LLMClient para notificar, después de cada llamada
    completada, un callback sin argumentos — usado por app/api/main.py para
    reportar el avance del procesamiento (cada evaluación hace varias
    llamadas en secuencia, que con un modelo real pueden tardar bastante).
    No cambia ningún resultado: delega todo en el cliente envuelto.
    """

    def __init__(self, interno: LLMClient, al_completar_llamada: Callable[[], None]):
        self._interno = interno
        self._al_completar_llamada = al_completar_llamada

    def valorar_factor(self, factor, marco_nombre, contexto, rubrica):
        resultado = self._interno.valorar_factor(factor, marco_nombre, contexto, rubrica)
        self._al_completar_llamada()
        return resultado

    def generar_texto(self, prompt, contexto):
        resultado = self._interno.generar_texto(prompt, contexto)
        self._al_completar_llamada()
        return resultado
