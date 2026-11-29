"""Pruebas de la ponderación de factores de adecuación (4.8.1 / Anexo B.9)."""
from app.core.models import Brecha, Organizacion
from app.core.weighting import calcular_pesos


def _org(**kwargs) -> Organizacion:
    base = dict(
        nombre="Org de prueba",
        sector="salud",
        tamano="mediana",
        nivel_regulacion="medio",
        entorno_tecnologico="intermedio",
        cantidad_personas=35,
        cantidad_sedes=1,
        opera_en_mas_de_un_pais=False,
        cantidad_sistemas_criticos=5,
        intercambios_automatizados=True,
        conviven_sistemas_heredados_y_nube=False,
        organismo_control_audita=False,
        certificacion_exigida=False,
        trata_datos_sensibles=True,
        personal_gestion_datos=1,
        presupuesto_asignado=False,
    )
    base.update(kwargs)
    return Organizacion(**base)


def test_pesos_suman_uno():
    pesos, _ = calcular_pesos([], _org())
    assert abs(sum(pesos.values()) - 1.0) < 1e-9


def test_punto_de_partida_neutro_sin_datos():
    """Sin ningún dato de relevamiento, los cinco factores quedan en nivel 2 (pesos iguales)."""
    org = _org(
        cantidad_personas=None, cantidad_sedes=None, opera_en_mas_de_un_pais=None,
        cantidad_sistemas_criticos=None, intercambios_automatizados=None,
        organismo_control_audita=None, certificacion_exigida=None, trata_datos_sensibles=None,
        personal_gestion_datos=None, presupuesto_asignado=None,
    )
    pesos, detalle = calcular_pesos([], org)
    assert all(abs(p - 0.20) < 1e-9 for p in pesos.values())
    assert all(d.nivel_final == 2 and d.parcial for d in detalle.values())


def test_es_deterministico():
    org = _org()
    brechas = [Brecha(capacidad_id="c1", estado_actual=1, estado_objetivo=4)]
    pesos1, _ = calcular_pesos(brechas, org)
    pesos2, _ = calcular_pesos(brechas, org)
    assert pesos1 == pesos2


def test_normativa_sube_a_nivel_3_si_organismo_audita():
    org = _org(organismo_control_audita=True)
    _, detalle = calcular_pesos([], org)
    assert detalle["normativa"].nivel_final == 3


def test_organizacional_baja_a_nivel_1_pyme_una_sede():
    org = _org(cantidad_personas=20, cantidad_sedes=1, opera_en_mas_de_un_pais=False)
    _, detalle = calcular_pesos([], org)
    assert detalle["organizacional"].nivel_final == 1


def test_organizacional_sube_a_nivel_3_multinacional():
    org = _org(cantidad_personas=300, opera_en_mas_de_un_pais=True)
    _, detalle = calcular_pesos([], org)
    assert detalle["organizacional"].nivel_final == 3


def test_funcional_no_desciende_de_nivel_2():
    brechas = [Brecha(capacidad_id="c1", estado_actual=4, estado_objetivo=4)]  # sin brecha
    _, detalle = calcular_pesos(brechas, _org())
    assert detalle["funcional"].nivel_final == 2


def test_funcional_sube_a_3_con_brecha_de_prioridad_alta():
    brechas = [Brecha(capacidad_id="c1", estado_actual=1, estado_objetivo=4)]  # B=3 -> prioridad alta
    _, detalle = calcular_pesos(brechas, _org())
    assert detalle["funcional"].nivel_final == 3


def test_viabilidad_sube_a_3_sin_personal_ni_presupuesto():
    org = _org(personal_gestion_datos=0, presupuesto_asignado=False)
    _, detalle = calcular_pesos([], org)
    assert detalle["viabilidad"].nivel_final == 3


def test_viabilidad_baja_a_1_con_equipo_y_presupuesto():
    org = _org(personal_gestion_datos=2, presupuesto_asignado=True)
    _, detalle = calcular_pesos([], org)
    assert detalle["viabilidad"].nivel_final == 1


def test_ningun_peso_pesa_mas_del_triple_que_otro():
    """Al operar sobre niveles 1-3, ningún factor puede pesar más del triple que otro."""
    org = _org(
        organismo_control_audita=True,  # normativa=3
        cantidad_personas=20, cantidad_sedes=1, opera_en_mas_de_un_pais=False,  # organizacional=1
    )
    pesos, _ = calcular_pesos([], org)
    assert max(pesos.values()) <= 3 * min(pesos.values()) + 1e-9


def test_ajuste_del_consultor_requiere_justificacion():
    import pytest

    with pytest.raises(ValueError):
        calcular_pesos([], _org(), ajustes={"normativa": {"nivel": 3, "justificacion": "  "}})


def test_ajuste_del_consultor_conserva_nivel_de_regla():
    pesos, detalle = calcular_pesos(
        [], _org(), ajustes={"normativa": {"nivel": 3, "justificacion": "Cliente regulado por un ente externo no capturado por las reglas."}}
    )
    d = detalle["normativa"]
    assert d.nivel_regla == 2  # la regla por sí sola no lo elevaba
    assert d.nivel_final == 3
    assert d.ajustado is True
    assert d.justificacion_consultor


def test_funcional_no_puede_ajustarse_por_debajo_de_2():
    import pytest

    with pytest.raises(ValueError):
        calcular_pesos([], _org(), ajustes={"funcional": {"nivel": 1, "justificacion": "intento inválido"}})


def test_umbrales_personalizados_cambian_el_nivel_tecnico():
    """Con el umbral por defecto (10), 6 sistemas no eleva el factor técnico a
    nivel 3; bajando el umbral configurado a 5, el mismo relevamiento sí lo eleva."""
    org = _org(cantidad_sistemas_criticos=6, intercambios_automatizados=True, conviven_sistemas_heredados_y_nube=False)
    _, detalle_defecto = calcular_pesos([], org)
    assert detalle_defecto["tecnica"].nivel_final == 2

    from app.core.configuracion import umbrales_por_defecto

    umbrales_custom = umbrales_por_defecto()
    umbrales_custom["tecnica_sistemas_nivel_alto"] = 5
    _, detalle_custom = calcular_pesos([], org, umbrales=umbrales_custom)
    assert detalle_custom["tecnica"].nivel_final == 3


def test_umbral_funcional_personalizado():
    """Con el 50% por defecto, 4 de 10 capacidades con brecha>=2 no alcanza el
    umbral; subiendo el umbral configurado a 30%, sí lo alcanza."""
    brechas = (
        [Brecha(capacidad_id=f"c{i}", estado_actual=1, estado_objetivo=3) for i in range(4)]  # brecha=2 cada una
        + [Brecha(capacidad_id=f"c{i}", estado_actual=3, estado_objetivo=4) for i in range(4, 10)]  # brecha=1 cada una
    )
    _, detalle_defecto = calcular_pesos(brechas, _org())
    assert detalle_defecto["funcional"].nivel_final == 2

    from app.core.configuracion import umbrales_por_defecto

    umbrales_custom = umbrales_por_defecto()
    umbrales_custom["funcional_pct_capacidades_brecha"] = 0.3
    _, detalle_custom = calcular_pesos(brechas, _org(), umbrales=umbrales_custom)
    assert detalle_custom["funcional"].nivel_final == 3
