"""
Tests de la interfaz (Streamlit) del incremento, usando el framework
oficial de testing de Streamlit (`streamlit.testing.v1.AppTest`), que
ejecuta la app sin navegador. Corre contra una API real en un puerto de
prueba (se levanta con uvicorn en un thread) y una base SQLite aislada.

Cubre exactamente los dos bugs reales que este incremento encontró y
corrigió durante su desarrollo:
  1. Limpiar st.session_state en cada render sin autenticar rompía el
     envío del formulario de login (ver ui/streamlit_app.py).
  2. Calcular el value= de un slider a partir del valor devuelto por otro
     slider de la misma corrida hacía que Streamlit descartara un cambio
     ya guardado por el usuario (ver ui/pages_app/evaluaciones.py).
"""
import os
import socket
import tempfile
import threading
import time

import pytest

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"


def _puerto_libre() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="module")
def api_url():
    import uvicorn
    from app.db.engine import engine
    from app.db.orm import Base

    Base.metadata.create_all(engine)

    from app.api.main import app

    puerto = _puerto_libre()
    config = uvicorn.Config(app, host="127.0.0.1", port=puerto, log_level="error")
    server = uvicorn.Server(config)
    hilo = threading.Thread(target=server.run, daemon=True)
    hilo.start()
    for _ in range(50):
        if server.started:
            break
        time.sleep(0.1)
    os.environ["API_URL"] = f"http://127.0.0.1:{puerto}"
    yield os.environ["API_URL"]
    server.should_exit = True
    hilo.join(timeout=5)


def _app(api_url):
    from streamlit.testing.v1 import AppTest

    os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    at = AppTest.from_file("ui/streamlit_app.py", default_timeout=30)
    return at


def test_sin_sesion_muestra_login(api_url):
    at = _app(api_url)
    at.run()
    assert at.exception.__len__() == 0
    assert at.title[0].value == "Sistema de apoyo a la selección de marcos de gestión de datos"
    # No debe mostrarse ningún módulo interno sin autenticar.
    assert not any(b.key == "nav_organizaciones" for b in at.button)


def test_login_incorrecto_muestra_error(api_url):
    at = _app(api_url)
    at.run()
    email = [ti for ti in at.text_input if "Correo" in ti.label][0]
    pw = [ti for ti in at.text_input if "Contraseña" in ti.label][0]
    btn = [b for b in at.button if b.label == "Iniciar sesión"][0]
    email.set_value("demo@tesis.local")
    pw.set_value("clave-incorrecta")
    btn.click()
    at.run()
    assert len(at.error) > 0
    assert "token" not in at.session_state


def test_login_correcto_muestra_menu(api_url):
    at = _app(api_url)
    at.run()
    email = [ti for ti in at.text_input if "Correo" in ti.label][0]
    pw = [ti for ti in at.text_input if "Contraseña" in ti.label][0]
    btn = [b for b in at.button if b.label == "Iniciar sesión"][0]
    email.set_value("demo@tesis.local")
    pw.set_value("Demo123!")
    btn.click()
    at.run()
    assert at.exception.__len__() == 0
    assert at.title[0].value == "Menú principal"
    assert "token" in at.session_state


def test_flujo_completo_organizacion_y_evaluacion(api_url):
    """Login -> registrar organización -> evaluación -> guardado parcial -> finalizar -> aprobar."""
    import json
    import urllib.request

    def call(method, path, token=None, body=None):
        req = urllib.request.Request(
            api_url + path,
            data=json.dumps(body).encode() if body is not None else None,
            headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})},
            method=method,
        )
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read())

    token = call("POST", "/auth/login", body={"email": "demo@tesis.local", "password": "Demo123!"})["token"]
    usuario = call("GET", "/auth/me", token=token)
    org = call(
        "POST", "/organizaciones", token=token,
        body={
            "nombre": "Org Test UI Completa", "sector": "salud", "pais": "Argentina", "localidad": "Rosario",
            "codigo_postal": "2000", "telefono": "+54 341 000-0000", "entorno_tecnologico_nivel": 2,
            "cantidad_personas": 15, "prioridades": [],
        },
    )
    ev = call("POST", "/evaluaciones", token=token, body={"organizacion_id": org["id"]})

    from streamlit.testing.v1 import AppTest

    at = _app(api_url)
    at.session_state["token"] = token
    at.session_state["usuario"] = usuario
    at.session_state["pagina_activa"] = "evaluaciones"
    at.session_state["ev_vista"] = "detalle"
    at.session_state["ev_id_actual"] = ev["id"]
    at.run()
    assert at.exception.__len__() == 0
    assert len(list(at.select_slider)) == 20  # 10 capacidades x (actual, objetivo)

    for s in [s for s in at.select_slider if s.label == "Nivel actual"]:
        s.set_value(1)
    for s in [s for s in at.select_slider if s.label == "Nivel objetivo"]:
        s.set_value(4)
    at.run()

    ev_parcial = call("GET", f"/evaluaciones/{ev['id']}", token=token)
    assert ev_parcial["progreso_pct"] == 100
    # Regresión del bug de value= dinámico: el objetivo debe haberse guardado en 4, no en 1.
    assert all(o["nivel_objetivo"] == 4 for o in ev_parcial["objetivos"])

    btn_finalizar = [b for b in at.button if "Finalizar evaluación" in (b.label or "")][0]
    assert btn_finalizar.disabled is False
    btn_finalizar.click()
    at.run()
    assert at.exception.__len__() == 0

    ev_final = call("GET", f"/evaluaciones/{ev['id']}", token=token)
    assert ev_final["estado"] == "pendiente_validacion"
    assert len(ev_final["resultado"]["brechas"]) == 10
    assert all(b["valor"] == 3 for b in ev_final["resultado"]["brechas"])  # Bj = 4 - 1

    # Re-render en estado "pendiente_validacion": debe mostrar los resultados y permitir aprobar.
    at2 = _app(api_url)
    at2.session_state["token"] = token
    at2.session_state["usuario"] = usuario
    at2.session_state["pagina_activa"] = "evaluaciones"
    at2.session_state["ev_vista"] = "detalle"
    at2.session_state["ev_id_actual"] = ev["id"]
    at2.run()
    assert at2.exception.__len__() == 0
    headers = [m.value for m in at2.markdown if m.value.startswith("###")]
    assert "### Brechas identificadas" in headers
    assert "### Ranking de alternativas" in headers
    assert "### Recomendación" in headers

    btn_aprobar = [b for b in at2.button if "Aprobar" in (b.label or "")][0]
    btn_aprobar.click()
    at2.run()
    assert at2.exception.__len__() == 0

    ev_aprobada = call("GET", f"/evaluaciones/{ev['id']}", token=token)
    assert ev_aprobada["estado"] == "aprobado"


def test_modulos_marcos_y_ajustes_renderizan_sin_error(api_url):
    import json
    import urllib.request

    req = urllib.request.Request(
        api_url + "/auth/login",
        data=json.dumps({"email": "demo@tesis.local", "password": "Demo123!"}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read())

    for pagina, titulo in [("marcos", "Marcos"), ("ajustes", "Ajustes"), ("evaluaciones", "Evaluaciones")]:
        at = _app(api_url)
        at.session_state["token"] = data["token"]
        at.session_state["usuario"] = data["usuario"]
        at.session_state["pagina_activa"] = pagina
        at.run()
        assert at.exception.__len__() == 0
        assert at.title[0].value == titulo
