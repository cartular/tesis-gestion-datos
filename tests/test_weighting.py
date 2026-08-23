from app.core.weighting import pesos_por_regla


def test_pesos_suman_uno():
    contexto = {"nivel_regulacion": "alto", "entorno_tecnologico": "avanzado", "tamano": "pequeña"}
    pesos, _ = pesos_por_regla(contexto)
    assert abs(sum(pesos.values()) - 1.0) < 1e-6


def test_pesos_base_suman_uno_sin_ajustes():
    pesos, motivo = pesos_por_regla({"nivel_regulacion": "medio", "entorno_tecnologico": "intermedio", "tamano": "mediana"})
    assert abs(sum(pesos.values()) - 1.0) < 1e-6
    assert "sin ajustes" in motivo


def test_regulacion_alta_incrementa_normativa():
    pesos_base, _ = pesos_por_regla({"nivel_regulacion": "medio", "entorno_tecnologico": "intermedio", "tamano": "mediana"})
    pesos_alto, _ = pesos_por_regla({"nivel_regulacion": "alto", "entorno_tecnologico": "intermedio", "tamano": "mediana"})
    assert pesos_alto["normativa"] > pesos_base["normativa"]


def test_es_determinístico():
    contexto = {"nivel_regulacion": "alto", "entorno_tecnologico": "basico", "tamano": "pequeña"}
    pesos1, _ = pesos_por_regla(contexto)
    pesos2, _ = pesos_por_regla(contexto)
    assert pesos1 == pesos2
