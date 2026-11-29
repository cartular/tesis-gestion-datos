"""Pruebas de los umbrales configurables del motor (4.8.3 / Anexo B.9, Tabla B.30)."""
import pytest

from app.core.configuracion import UMBRALES_CATALOGO, umbrales_por_defecto, validar_valor


def test_catalogo_tiene_exactamente_los_umbrales_marcados_como_convencion():
    """Solo se exponen los umbrales que la Tabla B.30 marca como "Convención
    explícita" o "Convención de diseño, configurable", más el umbral de
    proximidad del apartado 4.8.3. Los demás (p. ej. 50/250 colaboradores,
    de la clasificación de PyME de la Comisión Europea) quedan fijos."""
    assert set(UMBRALES_CATALOGO.keys()) == {
        "umbral_proximidad",
        "funcional_pct_capacidades_brecha",
        "tecnica_sistemas_nivel_bajo",
        "tecnica_sistemas_nivel_alto",
    }


def test_valores_por_defecto_coinciden_con_el_anexo_b9():
    defecto = umbrales_por_defecto()
    assert defecto["umbral_proximidad"] == 0.15
    assert defecto["funcional_pct_capacidades_brecha"] == 0.5
    assert defecto["tecnica_sistemas_nivel_bajo"] == 3
    assert defecto["tecnica_sistemas_nivel_alto"] == 10


def test_rechaza_parametro_desconocido():
    with pytest.raises(ValueError):
        validar_valor("umbral_inexistente", 1.0)


def test_rechaza_valor_fuera_de_rango():
    with pytest.raises(ValueError):
        validar_valor("funcional_pct_capacidades_brecha", 1.5)


def test_rechaza_nivel_bajo_mayor_o_igual_al_nivel_alto():
    actuales = umbrales_por_defecto()
    with pytest.raises(ValueError):
        validar_valor("tecnica_sistemas_nivel_bajo", 10, actuales)
    with pytest.raises(ValueError):
        validar_valor("tecnica_sistemas_nivel_alto", 3, actuales)


def test_acepta_valor_valido():
    actuales = umbrales_por_defecto()
    validar_valor("umbral_proximidad", 0.2, actuales)
    validar_valor("tecnica_sistemas_nivel_bajo", 5, actuales)
