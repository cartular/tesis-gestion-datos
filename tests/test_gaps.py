from app.core.gaps import calcular_brechas, capacidades_requeridas, prioridad_brecha
from app.core.models import RespuestaRelevamiento, ObjetivoMejora


def test_bj_igual_a_eo_menos_ea():
    respuestas = [RespuestaRelevamiento(capacidad_id="gobierno_datos", nivel_actual=2)]
    objetivos = [ObjetivoMejora(capacidad_id="gobierno_datos", nivel_objetivo=4)]
    brechas = calcular_brechas(respuestas, objetivos)
    assert len(brechas) == 1
    assert brechas[0].valor == 2  # 4 - 2


def test_brecha_sin_objetivo_se_ignora():
    respuestas = [RespuestaRelevamiento(capacidad_id="a", nivel_actual=1)]
    objetivos = []
    assert calcular_brechas(respuestas, objetivos) == []


def test_capacidades_requeridas_filtra_solo_positivas():
    respuestas = [
        RespuestaRelevamiento(capacidad_id="a", nivel_actual=3),
        RespuestaRelevamiento(capacidad_id="b", nivel_actual=2),
    ]
    objetivos = [
        ObjetivoMejora(capacidad_id="a", nivel_objetivo=3),  # sin brecha
        ObjetivoMejora(capacidad_id="b", nivel_objetivo=5),  # brecha=3
    ]
    brechas = calcular_brechas(respuestas, objetivos)
    requeridas = capacidades_requeridas(brechas)
    assert len(requeridas) == 1
    assert requeridas[0].capacidad_id == "b"


def test_prioridad_brecha_umbrales():
    from app.core.models import Brecha

    assert prioridad_brecha(Brecha("x", 1, 4)) == "alta"    # Bj=3
    assert prioridad_brecha(Brecha("x", 2, 3)) == "media"   # Bj=1
    assert prioridad_brecha(Brecha("x", 3, 3)) == "baja"    # Bj=0
