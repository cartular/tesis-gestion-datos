from app.core.engine import calcular_nivel_adecuacion, detectar_proximidad, evaluar_marcos
from app.core.llm import MockLLMClient
from app.core.models import Brecha, NivelValoracion, Organizacion, ResultadoAdecuacion, ValoracionFactor
from app.core.weighting import calcular_pesos


def test_nam_es_suma_ponderada():
    valoraciones = [
        ValoracionFactor("funcional", NivelValoracion.ALTO, "", "regla"),
        ValoracionFactor("organizacional", NivelValoracion.MEDIO, "", "ia"),
        ValoracionFactor("tecnica", NivelValoracion.ALTO, "", "ia"),
        ValoracionFactor("normativa", NivelValoracion.BAJO, "", "ia"),
        ValoracionFactor("viabilidad", NivelValoracion.MEDIO, "", "ia"),
    ]
    pesos = {"funcional": 0.35, "organizacional": 0.20, "tecnica": 0.15, "normativa": 0.15, "viabilidad": 0.15}
    na = calcular_nivel_adecuacion(valoraciones, pesos)
    # Ejemplo de la Tabla 30 del Capítulo IV: NAm = 2.35
    assert na == 2.35


def test_nam_dentro_de_rango_1_3():
    org = Organizacion(
        nombre="Test",
        sector="salud",
        tamano="grande",
        nivel_regulacion="alto",
        entorno_tecnologico="avanzado",
    )
    brechas = [Brecha("gobierno_datos", 1, 5), Brecha("calidad_datos", 2, 4)]
    pesos, _ = calcular_pesos(brechas, org)
    ranking = evaluar_marcos(brechas, org, MockLLMClient(), pesos)
    for r in ranking:
        assert 1.0 <= r.nivel_adecuacion <= 3.0


def test_ranking_ordenado_descendente():
    org = Organizacion(
        nombre="Test", sector="retail", tamano="mediana",
        nivel_regulacion="medio", entorno_tecnologico="intermedio",
    )
    brechas = [Brecha("calidad_datos", 1, 5), Brecha("seguridad_informacion", 2, 5)]
    pesos, _ = calcular_pesos(brechas, org)
    ranking = evaluar_marcos(brechas, org, MockLLMClient(), pesos)
    valores = [r.nivel_adecuacion for r in ranking]
    assert valores == sorted(valores, reverse=True)


def test_deteccion_proximidad():
    r1 = ResultadoAdecuacion("v1", "m1", "Marco 1", [], {}, 2.30, {})
    r2 = ResultadoAdecuacion("v2", "m2", "Marco 2", [], {}, 2.25, {})
    r3 = ResultadoAdecuacion("v3", "m3", "Marco 3", [], {}, 1.50, {})
    assert detectar_proximidad([r1, r2], umbral=0.15) is True
    assert detectar_proximidad([r1, r3], umbral=0.15) is False


def test_evaluacion_es_reproducible_con_mock_llm():
    org = Organizacion(
        nombre="Test", sector="finanzas", tamano="pequeña",
        nivel_regulacion="alto", entorno_tecnologico="basico",
    )
    brechas = [Brecha("gobierno_datos", 1, 4), Brecha("riesgo_cumplimiento", 2, 5)]
    pesos, _ = calcular_pesos(brechas, org)
    ranking1 = evaluar_marcos(brechas, org, MockLLMClient(), pesos)
    ranking2 = evaluar_marcos(brechas, org, MockLLMClient(), pesos)
    assert [r.nivel_adecuacion for r in ranking1] == [r.nivel_adecuacion for r in ranking2]
