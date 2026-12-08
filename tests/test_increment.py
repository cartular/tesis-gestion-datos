"""
Tests del incremento: acceso, menú modular, organizaciones y evaluaciones
con guardado parcial (ver punto 13 del incremento).

Usa una base SQLite aislada (no la de desarrollo) creada antes de importar
cualquier módulo de la app, para que app/db/engine.py tome esta URL.
"""
import os
import tempfile

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["UPLOADS_DIR"] = tempfile.mkdtemp()

import pytest  # noqa: E402
from starlette.testclient import TestClient  # noqa: E402

from app.core.models import derivar_categoria_tamano  # noqa: E402
from app.db.orm import Base  # noqa: E402
from app.db.engine import engine  # noqa: E402
from app.db.repository import store  # noqa: E402
from app.db.seed import DEMO_EMAIL, DEMO_PASSWORD  # noqa: E402


@pytest.fixture(autouse=True, scope="module")
def _schema():
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture()
def client():
    from app.api.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture()
def token(client):
    r = client.post("/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture()
def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def _payload_organizacion(**overrides):
    payload = {
        "nombre": "Empresa de Prueba",
        "sector": "tecnología",
        "pais": "Argentina",
        "localidad": "Buenos Aires",
        "codigo_postal": "1000",
        "telefono": "+54 11 5555-0000",
        "entorno_tecnologico_nivel": 3,
        "cantidad_personas": 30,
        "prioridades": [{"texto": "mejorar la calidad de los datos", "orden": 1}],
    }
    payload.update(overrides)
    return payload


# --- Usuario demo / login ---------------------------------------------------

def test_seed_usuario_demo_es_idempotente(client):
    from app.db.seed import seed_usuario_demo

    seed_usuario_demo()
    seed_usuario_demo()
    usuario = store.obtener_usuario_por_email(DEMO_EMAIL)
    assert usuario is not None


def test_login_correcto(client):
    r = client.post("/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert r.status_code == 200
    assert "token" in r.json()


def test_login_incorrecto(client):
    r = client.post("/auth/login", json={"email": DEMO_EMAIL, "password": "mala-clave"})
    assert r.status_code == 401


def test_password_nunca_en_texto_plano():
    usuario = store.obtener_usuario_por_email(DEMO_EMAIL)
    assert usuario.password_hash != DEMO_PASSWORD
    assert usuario.password_hash.startswith("$2b$")


# --- Protección de rutas -----------------------------------------------------

def test_rutas_protegidas_sin_token(client):
    assert client.get("/organizaciones").status_code == 401
    assert client.get("/evaluaciones").status_code == 401
    assert client.get("/capacidades").status_code == 401


def test_ruta_protegida_con_token_invalido(client):
    r = client.get("/organizaciones", headers={"Authorization": "Bearer token-inventado"})
    assert r.status_code == 401


# --- Organizaciones -----------------------------------------------------------

def test_crear_organizacion(client, auth_headers):
    r = client.post("/organizaciones", json=_payload_organizacion(), headers=auth_headers)
    assert r.status_code == 201
    assert r.json()["nombre"] == "Empresa de Prueba"


def test_requiere_telefono_o_email(client, auth_headers):
    payload = _payload_organizacion(nombre="Sin Contacto")
    del payload["telefono"]
    r = client.post("/organizaciones", json=payload, headers=auth_headers)
    assert r.status_code == 422


def test_valida_formato_de_email(client, auth_headers):
    payload = _payload_organizacion(nombre="Email Malo", email="no-es-un-email")
    del payload["telefono"]
    r = client.post("/organizaciones", json=payload, headers=auth_headers)
    assert r.status_code == 422


def test_detecta_posibles_duplicados(client, auth_headers):
    r1 = client.post("/organizaciones", json=_payload_organizacion(nombre="Acme SA"), headers=auth_headers)
    assert r1.status_code == 201

    r2 = client.post(
        "/organizaciones",
        json=_payload_organizacion(nombre="  ACME   sa  "),
        headers=auth_headers,
    )
    assert r2.status_code == 409
    assert r2.json()["error"] == "posible_duplicado"

    # Confirmando explícitamente, se permite crear la homónima.
    r3 = client.post(
        "/organizaciones",
        json=_payload_organizacion(nombre="Acme SA", confirmar_duplicado=True),
        headers=auth_headers,
    )
    assert r3.status_code == 201


def test_derivacion_categoria_tamano():
    assert derivar_categoria_tamano(5) == "micro"
    assert derivar_categoria_tamano(10) == "micro"
    assert derivar_categoria_tamano(11) == "pequeña"
    assert derivar_categoria_tamano(50) == "pequeña"
    assert derivar_categoria_tamano(51) == "mediana"
    assert derivar_categoria_tamano(250) == "mediana"
    assert derivar_categoria_tamano(251) == "grande"


# --- Evaluaciones: creación, guardado parcial, finalización -----------------

def _crear_org_y_evaluacion(client, auth_headers, nombre="Org Evaluada"):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre=nombre), headers=auth_headers).json()
    ev = client.post("/evaluaciones", json={"organizacion_id": org["id"]}, headers=auth_headers).json()
    return org, ev


def test_crear_evaluacion_en_borrador(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Borrador")
    assert ev["estado_label"] == "Borrador"
    assert ev["progreso_pct"] == 0


def test_no_permite_dos_evaluaciones_activas(client, auth_headers):
    org, _ = _crear_org_y_evaluacion(client, auth_headers, "Org Sin Duplicar Evals")
    r = client.post("/evaluaciones", json={"organizacion_id": org["id"]}, headers=auth_headers)
    assert r.status_code == 409
    assert r.json()["error"] == "evaluacion_activa_existente"


def test_guardado_parcial_y_recuperacion(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Guardado Parcial")
    r = client.patch(
        f"/evaluaciones/{ev['id']}/respuestas",
        json={"respuestas": [{"capacidad_id": "gobierno_datos", "nivel_actual": 2}], "objetivos": []},
        headers=auth_headers,
    )
    assert r.status_code == 200
    assert r.json()["progreso_pct"] == 0  # falta el objetivo de esa misma capacidad

    # Recuperar la evaluación incompleta más tarde: los datos parciales siguen ahí.
    r2 = client.get(f"/evaluaciones/{ev['id']}", headers=auth_headers)
    assert r2.status_code == 200
    assert r2.json()["respuestas"][0]["nivel_actual"] == 2


def test_objetivo_no_puede_ser_menor_al_actual(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Validacion Objetivo")
    r = client.patch(
        f"/evaluaciones/{ev['id']}/respuestas",
        json={
            "respuestas": [{"capacidad_id": "gobierno_datos", "nivel_actual": 4}],
            "objetivos": [{"capacidad_id": "gobierno_datos", "nivel_objetivo": 2}],
        },
        headers=auth_headers,
    )
    assert r.status_code == 422
    assert r.json()["error"] == "objetivo_menor_a_actual"


def test_no_finaliza_evaluacion_incompleta(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Incompleta")
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas",
        json={
            "respuestas": [{"capacidad_id": "gobierno_datos", "nivel_actual": 2}],
            "objetivos": [{"capacidad_id": "gobierno_datos", "nivel_objetivo": 4}],
        },
        headers=auth_headers,
    )
    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 422
    assert r.json()["error"] == "evaluacion_incompleta"
    assert len(r.json()["capacidades_incompletas"]) == 9


def test_calculo_de_progreso(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Progreso")
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    total = len(capacidades)
    mitad = capacidades[: total // 2]
    r = client.patch(
        f"/evaluaciones/{ev['id']}/respuestas",
        json={
            "respuestas": [{"capacidad_id": c["id"], "nivel_actual": 2} for c in mitad],
            "objetivos": [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in mitad],
        },
        headers=auth_headers,
    )
    assert r.json()["progreso_pct"] == round(100 * len(mitad) / total)


def test_finalizar_calcula_brecha_y_persiste_contexto(client, auth_headers):
    org, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Finaliza")
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "ponderacion_pendiente"
    r = client.post(f"/evaluaciones/{ev['id']}/finalizar", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "procesando"
    data = client.get(f"/evaluaciones/{ev['id']}", headers=auth_headers).json()
    assert data["estado_label"] == "Finalizada"
    assert all(b["valor"] == 3 for b in data["resultado"]["brechas"])
    assert data["contexto"]["nombre"] == org["nombre"]


def test_consulta_evaluaciones_finalizadas_no_las_modifica(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Consulta Finalizada")
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 3} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    client.post(f"/evaluaciones/{ev['id']}/finalizar", headers=auth_headers)

    r1 = client.get(f"/evaluaciones/{ev['id']}", headers=auth_headers)
    r2 = client.get(f"/evaluaciones/{ev['id']}", headers=auth_headers)
    assert r1.json()["resultado"] == r2.json()["resultado"]


def test_preserva_logica_existente_de_calculo(client, auth_headers):
    """El motor (adequacy/weighting/engine) sigue siendo el mismo: mismo cálculo, misma entrada -> mismo resultado."""
    from app.core.engine import evaluar_marcos
    from app.core.llm import MockLLMClient
    from app.core.models import Brecha, Organizacion
    from app.core.weighting import calcular_pesos

    org = Organizacion(
        nombre="Test", sector="salud", tamano="grande", nivel_regulacion="alto", entorno_tecnologico="avanzado"
    )
    brechas = [Brecha("gobierno_datos", 1, 5), Brecha("calidad_datos", 2, 4)]
    pesos, _ = calcular_pesos(brechas, org)
    ranking = evaluar_marcos(brechas, org, MockLLMClient(), pesos)
    for r in ranking:
        assert 1.0 <= r.nivel_adecuacion <= 3.0


# --- Documentos de respaldo (incremento 2) -----------------------------------

def _crear_org(client, auth_headers, nombre="Org con Documentos"):
    r = client.post("/organizaciones", json=_payload_organizacion(nombre=nombre), headers=auth_headers)
    assert r.status_code == 201
    return r.json()


def test_subir_y_listar_documento(client, auth_headers):
    org = _crear_org(client, auth_headers, "Org Documentos Subida")
    r = client.post(
        f"/organizaciones/{org['id']}/documentos",
        files={"archivo": ("relevamiento.pdf", b"contenido de prueba", "application/pdf")},
        headers=auth_headers,
    )
    assert r.status_code == 201
    doc = r.json()
    assert doc["nombre_original"] == "relevamiento.pdf"
    assert doc["tamano_bytes"] == len(b"contenido de prueba")

    r = client.get(f"/organizaciones/{org['id']}/documentos", headers=auth_headers)
    assert r.status_code == 200
    assert len(r.json()) == 1
    assert r.json()[0]["id"] == doc["id"]


def test_descargar_documento_devuelve_el_mismo_contenido(client, auth_headers):
    org = _crear_org(client, auth_headers, "Org Documentos Descarga")
    contenido = b"%PDF-1.4 contenido real de prueba"
    subida = client.post(
        f"/organizaciones/{org['id']}/documentos",
        files={"archivo": ("informe.pdf", contenido, "application/pdf")},
        headers=auth_headers,
    ).json()

    r = client.get(f"/organizaciones/{org['id']}/documentos/{subida['id']}", headers=auth_headers)
    assert r.status_code == 200
    assert r.content == contenido


def test_eliminar_documento(client, auth_headers):
    org = _crear_org(client, auth_headers, "Org Documentos Eliminar")
    subida = client.post(
        f"/organizaciones/{org['id']}/documentos",
        files={"archivo": ("borrar.pdf", b"x", "application/pdf")},
        headers=auth_headers,
    ).json()

    r = client.delete(f"/organizaciones/{org['id']}/documentos/{subida['id']}", headers=auth_headers)
    assert r.status_code == 200

    r = client.get(f"/organizaciones/{org['id']}/documentos", headers=auth_headers)
    assert r.json() == []
    # el archivo en disco también se elimina
    r = client.get(f"/organizaciones/{org['id']}/documentos/{subida['id']}", headers=auth_headers)
    assert r.status_code == 404


def test_documentos_requieren_autenticacion(client):
    assert client.post("/organizaciones/cualquiera/documentos").status_code == 401
    assert client.get("/organizaciones/cualquiera/documentos").status_code == 401


def test_subir_documento_a_organizacion_inexistente(client, auth_headers):
    r = client.post(
        "/organizaciones/no-existe/documentos",
        files={"archivo": ("x.pdf", b"x", "application/pdf")},
        headers=auth_headers,
    )
    assert r.status_code == 404


# --- Usuarios y roles (incremento 2) -----------------------------------------

def test_usuario_demo_es_administrador(client):
    """El usuario demo es ADMIN para poder mostrar la gestión de usuarios sin pasos previos."""
    usuario = store.obtener_usuario_por_email(DEMO_EMAIL)
    rol = usuario.rol.value if hasattr(usuario.rol, "value") else usuario.rol
    assert rol == "ADMIN"


def test_no_admin_no_puede_gestionar_usuarios(client, auth_headers):
    """Un CONSULTANT recién creado no debe poder listar ni crear usuarios."""
    r = client.post(
        "/usuarios",
        json={"email": "consultor1@tesis.local", "nombre": "Consultor Uno", "password": "Clave1234!", "rol": "CONSULTANT"},
        headers=auth_headers,
    )
    assert r.status_code == 201
    login = client.post("/auth/login", json={"email": "consultor1@tesis.local", "password": "Clave1234!"})
    consultor_headers = {"Authorization": f"Bearer {login.json()['token']}"}

    assert client.get("/usuarios", headers=consultor_headers).status_code == 403
    assert client.post(
        "/usuarios",
        json={"email": "otro@tesis.local", "nombre": "Otro", "password": "Clave1234!"},
        headers=consultor_headers,
    ).status_code == 403


def test_admin_crea_lista_y_edita_usuario(client, auth_headers):
    r = client.post(
        "/usuarios",
        json={"email": "nuevo.consultor@tesis.local", "nombre": "Nueva Consultora", "password": "Clave1234!", "rol": "CONSULTANT"},
        headers=auth_headers,
    )
    assert r.status_code == 201
    creado = r.json()
    assert creado["rol"] == "CONSULTANT"
    assert creado["activo"] is True

    r = client.get("/usuarios", headers=auth_headers)
    assert r.status_code == 200
    assert any(u["email"] == "nuevo.consultor@tesis.local" for u in r.json())

    r = client.patch(f"/usuarios/{creado['id']}", json={"rol": "ADMIN", "activo": False}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["rol"] == "ADMIN"
    assert r.json()["activo"] is False

    # un usuario desactivado no puede loguearse
    r = client.post("/auth/login", json={"email": "nuevo.consultor@tesis.local", "password": "Clave1234!"})
    assert r.status_code == 401


def test_no_puede_quitarse_a_si_mismo_el_rol_admin(client, auth_headers):
    me = client.get("/auth/me", headers=auth_headers).json()
    r = client.patch(f"/usuarios/{me['id']}", json={"rol": "CONSULTANT"}, headers=auth_headers)
    assert r.status_code == 422


def test_no_puede_desactivarse_a_si_mismo(client, auth_headers):
    me = client.get("/auth/me", headers=auth_headers).json()
    r = client.patch(f"/usuarios/{me['id']}", json={"activo": False}, headers=auth_headers)
    assert r.status_code == 422


def test_email_duplicado_al_crear_usuario(client, auth_headers):
    client.post(
        "/usuarios",
        json={"email": "duplicado@tesis.local", "nombre": "Uno", "password": "Clave1234!"},
        headers=auth_headers,
    )
    r = client.post(
        "/usuarios",
        json={"email": "duplicado@tesis.local", "nombre": "Dos", "password": "Clave1234!"},
        headers=auth_headers,
    )
    assert r.status_code == 409


# --- Ponderación de factores de adecuación (Anexo B.9) -----------------------

def _completar_y_finalizar(client, auth_headers, org_id):
    ev = client.post("/evaluaciones", json={"organizacion_id": org_id}, headers=auth_headers).json()
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "ponderacion_pendiente"
    r = client.post(f"/evaluaciones/{ev['id']}/finalizar", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "procesando"
    return client.get(f"/evaluaciones/{ev['id']}", headers=auth_headers).json()


def test_no_se_puede_finalizar_sin_calcular_pesos_antes(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Sin Ponderacion")
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    r = client.post(f"/evaluaciones/{ev['id']}/finalizar", headers=auth_headers)
    assert r.status_code == 409


def test_calcular_pesos_no_usa_ia_y_queda_pendiente(client, auth_headers):
    org = client.post(
        "/organizaciones",
        json=_payload_organizacion(
            nombre="Org Pesos Pendientes",
            organismo_control_audita=True,
            certificacion_exigida=False,
            trata_datos_sensibles=False,
        ),
        headers=auth_headers,
    ).json()
    ev = client.post("/evaluaciones", json={"organizacion_id": org["id"]}, headers=auth_headers).json()
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["estado"] == "ponderacion_pendiente"
    assert data["resultado"] is None  # todavía no corrió el componente de IA
    assert abs(sum(data["pesos_pendientes"].values()) - 1.0) < 1e-9
    assert data["detalle_pesos_pendiente"]["normativa"]["nivel_final"] == 3  # organismo de control audita


def test_volver_al_diagnostico_desde_ponderacion_pendiente_permite_editar(client, auth_headers):
    """"Volver al diagnóstico" desde la pantalla de ponderación pendiente debe
    poder editar respuestas y volver a calcular, no quedar bloqueado."""
    org = client.post(
        "/organizaciones",
        json=_payload_organizacion(nombre="Org Volver Diagnostico"),
        headers=auth_headers,
    ).json()
    ev = client.post("/evaluaciones", json={"organizacion_id": org["id"]}, headers=auth_headers).json()
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "ponderacion_pendiente"

    # Vuelve al diagnóstico y cambia una respuesta: antes del fix, esto daba
    # 409 ("la evaluación ya fue finalizada") porque ponderacion_pendiente no
    # estaba en ESTADOS_EVALUACION_ACTIVOS.
    respuestas_editadas = [{"capacidad_id": c["id"], "nivel_actual": 2} for c in capacidades]
    r = client.patch(
        f"/evaluaciones/{ev['id']}/respuestas",
        json={"respuestas": respuestas_editadas, "objetivos": objetivos},
        headers=auth_headers,
    )
    assert r.status_code == 200

    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "ponderacion_pendiente"


def test_pesos_a_porcentajes_enteros_siempre_suma_100():
    from app.core.weighting import pesos_a_porcentajes_enteros

    pesos = {
        "funcional": 0.1797752808988764,
        "organizacional": 0.0898876404494382,
        "tecnica": 0.1797752808988764,
        "normativa": 0.2752808988764045,
        "viabilidad": 0.2752808988764045,
    }
    assert sum(round(p * 100) for p in pesos.values()) != 100  # redondeo individual: no da 100
    pct = pesos_a_porcentajes_enteros(pesos)
    assert sum(pct.values()) == 100


def test_ajustar_pesos_pendiente_recalcula_sin_procesar(client, auth_headers):
    org = client.post(
        "/organizaciones",
        json=_payload_organizacion(
            nombre="Org Ajuste Pendiente",
            organismo_control_audita=False,
            certificacion_exigida=False,
            trata_datos_sensibles=False,
        ),
        headers=auth_headers,
    ).json()
    ev = client.post("/evaluaciones", json={"organizacion_id": org["id"]}, headers=auth_headers).json()
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)

    justificacion = "El organismo sectorial anunció una auditoría no capturada por las reglas estándar."
    r = client.post(
        f"/evaluaciones/{ev['id']}/ajustar-pesos-pendiente",
        json={"ajustes": {"normativa": {"nivel": 3, "justificacion": justificacion}}},
        headers=auth_headers,
    )
    assert r.status_code == 200
    data = r.json()
    assert data["estado"] == "ponderacion_pendiente"  # no dispara la evaluación final
    assert data["resultado"] is None
    assert data["detalle_pesos_pendiente"]["normativa"]["nivel_final"] == 3
    assert data["detalle_pesos_pendiente"]["normativa"]["ajustado"] is True

    # El ajuste se conserva al generar la evaluación final.
    r = client.post(f"/evaluaciones/{ev['id']}/finalizar", headers=auth_headers)
    assert r.status_code == 200
    final = client.get(f"/evaluaciones/{ev['id']}", headers=auth_headers).json()
    assert final["resultado"]["detalle_pesos"]["normativa"]["nivel_final"] == 3
    assert final["resultado"]["detalle_pesos"]["normativa"]["ajustado"] is True


def test_organizacion_guarda_datos_de_relevamiento_para_ponderacion(client, auth_headers):
    payload = _payload_organizacion(
        nombre="Org Relevamiento Pesos",
        cantidad_sedes=1,
        opera_en_mas_de_un_pais=False,
        cantidad_sistemas_criticos=2,
        intercambios_automatizados=True,
        organismo_control_audita=True,
        certificacion_exigida=False,
        trata_datos_sensibles=True,
        personal_gestion_datos=0,
        presupuesto_asignado=False,
    )
    org = client.post("/organizaciones", json=payload, headers=auth_headers).json()
    assert org["organismo_control_audita"] is True
    assert org["personal_gestion_datos"] == 0

    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    detalle = resultado["resultado"]["detalle_pesos"]
    assert detalle["normativa"]["nivel_final"] == 3  # organismo de control audita
    assert detalle["viabilidad"]["nivel_final"] == 3  # sin personal ni presupuesto
    assert abs(sum(resultado["resultado"]["ranking"][0]["pesos"].values()) - 1.0) < 1e-9


def test_ajustar_pesos_requiere_justificacion(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Ajuste Sin Justificacion"), headers=auth_headers).json()
    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    ev_id = resultado["id"]
    r = client.post(
        f"/evaluaciones/{ev_id}/ajustar-pesos",
        json={"ajustes": {"normativa": {"nivel": 3, "justificacion": "   "}}},
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_ajustar_pesos_funcional_no_puede_bajar_de_2(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Ajuste Funcional Invalido"), headers=auth_headers).json()
    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    ev_id = resultado["id"]
    r = client.post(
        f"/evaluaciones/{ev_id}/ajustar-pesos",
        json={"ajustes": {"funcional": {"nivel": 1, "justificacion": "no debería permitirse"}}},
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_ajustar_pesos_sin_justificacion_da_mensaje_legible(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Entidad Mensaje Validacion Legible"), headers=auth_headers).json()
    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    ev_id = resultado["id"]
    r = client.post(
        f"/evaluaciones/{ev_id}/ajustar-pesos",
        json={"ajustes": {"normativa": {"nivel": 2, "justificacion": ""}}},
        headers=auth_headers,
    )
    assert r.status_code == 422
    mensaje = r.json()["error"]
    assert "pydantic.dev" not in mensaje  # no el volcado crudo de pydantic
    assert "justificacion" in mensaje


def test_ajustar_pesos_cambia_nivel_y_conserva_trazabilidad(client, auth_headers):
    payload = _payload_organizacion(
        nombre="Org Ajuste Trazable",
        organismo_control_audita=False,
        certificacion_exigida=False,
        trata_datos_sensibles=False,
    )
    org = client.post("/organizaciones", json=payload, headers=auth_headers).json()
    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    ev_id = resultado["id"]
    detalle_antes = resultado["resultado"]["detalle_pesos"]["normativa"]
    assert detalle_antes["nivel_final"] == 1  # regulación baja por regla

    justificacion = "El organismo sectorial anunció una auditoría no capturada por las reglas estándar."
    r = client.post(
        f"/evaluaciones/{ev_id}/ajustar-pesos",
        json={"ajustes": {"normativa": {"nivel": 3, "justificacion": justificacion}}},
        headers=auth_headers,
    )
    assert r.status_code == 200
    assert r.json()["estado"] == "procesando"
    ev = client.get(f"/evaluaciones/{ev_id}", headers=auth_headers).json()
    detalle_despues = ev["resultado"]["detalle_pesos"]["normativa"]
    assert detalle_despues["nivel_regla"] == 1  # se conserva el valor original
    assert detalle_despues["nivel_final"] == 3  # se aplica el ajuste
    assert detalle_despues["ajustado"] is True
    assert detalle_despues["justificacion_consultor"] == justificacion
    assert ev["ajustes_pesos"]["normativa"]["justificacion"] == justificacion

    # El peso de 'normativa' ahora pesa más que antes del ajuste.
    pesos_despues = ev["resultado"]["ranking"][0]["pesos"]
    pesos_antes = resultado["resultado"]["ranking"][0]["pesos"]
    assert pesos_despues["normativa"] > pesos_antes["normativa"]


def test_ajustar_pesos_factor_inexistente(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Factor Invalido"), headers=auth_headers).json()
    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    ev_id = resultado["id"]
    r = client.post(
        f"/evaluaciones/{ev_id}/ajustar-pesos",
        json={"ajustes": {"inexistente": {"nivel": 2, "justificacion": "x"}}},
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_no_se_puede_ajustar_pesos_de_evaluacion_sin_procesar(client, auth_headers):
    _, ev = _crear_org_y_evaluacion(client, auth_headers, "Org Sin Procesar")
    r = client.post(
        f"/evaluaciones/{ev['id']}/ajustar-pesos",
        json={"ajustes": {"normativa": {"nivel": 3, "justificacion": "x"}}},
        headers=auth_headers,
    )
    assert r.status_code == 409


def test_numero_de_evaluacion_es_secuencial_por_organizacion(client, auth_headers):
    org_a = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Numeracion A"), headers=auth_headers).json()
    org_b = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Numeracion B"), headers=auth_headers).json()

    ev_a1 = client.post("/evaluaciones", json={"organizacion_id": org_a["id"]}, headers=auth_headers).json()
    assert ev_a1["numero"] == 1

    ev_b1 = client.post("/evaluaciones", json={"organizacion_id": org_b["id"]}, headers=auth_headers).json()
    assert ev_b1["numero"] == 1  # numeración independiente por organización

    # Para poder crear una segunda evaluación en "Org Numeracion A" hay que
    # dejar la primera finalizada (no se permiten dos evaluaciones activas).
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 1} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    client.patch(
        f"/evaluaciones/{ev_a1['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    client.post(f"/evaluaciones/{ev_a1['id']}/calcular-pesos", headers=auth_headers)
    client.post(f"/evaluaciones/{ev_a1['id']}/finalizar", headers=auth_headers)

    ev_a2 = client.post("/evaluaciones", json={"organizacion_id": org_a["id"]}, headers=auth_headers).json()
    assert ev_a2["numero"] == 2


# --- Umbrales de configuración (apartado 4.8.3 / Anexo B.9) ------------------

def test_listar_umbrales(client, auth_headers):
    r = client.get("/sistema/umbrales", headers=auth_headers)
    assert r.status_code == 200
    claves = {u["clave"] for u in r.json()}
    assert claves == {
        "umbral_proximidad",
        "funcional_pct_capacidades_brecha",
        "tecnica_sistemas_nivel_bajo",
        "tecnica_sistemas_nivel_alto",
    }
    proximidad = next(u for u in r.json() if u["clave"] == "umbral_proximidad")
    assert proximidad["valor_actual"] == 0.15


def test_editar_umbral_requiere_sesion(client):
    r = client.patch("/sistema/umbrales/umbral_proximidad", json={"valor": 0.2})
    assert r.status_code == 401


def test_editar_umbral_y_ver_historial(client, auth_headers):
    r = client.patch(
        "/sistema/umbrales/umbral_proximidad",
        json={"valor": 0.25, "nota": "Ajuste de prueba"},
        headers=auth_headers,
    )
    assert r.status_code == 200
    assert r.json()["valor"] == 0.25

    r2 = client.get("/sistema/umbrales", headers=auth_headers)
    proximidad = next(u for u in r2.json() if u["clave"] == "umbral_proximidad")
    assert proximidad["valor_actual"] == 0.25
    assert proximidad["valor_por_defecto"] == 0.15  # el default no cambia, solo el vigente

    r3 = client.get("/sistema/umbrales/umbral_proximidad/historial", headers=auth_headers)
    assert r3.status_code == 200
    assert r3.json()[0]["valor"] == 0.25
    assert r3.json()[0]["nota"] == "Ajuste de prueba"


def test_editar_umbral_fuera_de_rango(client, auth_headers):
    r = client.patch(
        "/sistema/umbrales/funcional_pct_capacidades_brecha",
        json={"valor": 1.5},
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_editar_umbral_tecnico_inconsistente(client, auth_headers):
    r = client.patch(
        "/sistema/umbrales/tecnica_sistemas_nivel_bajo",
        json={"valor": 20},  # mayor al nivel_alto vigente (10)
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_editar_umbral_parametro_inexistente(client, auth_headers):
    r = client.patch("/sistema/umbrales/no_existe", json={"valor": 1}, headers=auth_headers)
    assert r.status_code == 422


# --- Estado del componente de IA ---------------------------------------------

def test_estado_componente_ia(client, auth_headers):
    r = client.get("/sistema/ia", headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["temperatura"] is None
    assert body["temperatura_configurable"] is False
    assert body["proveedor"] == "mock"  # sin ANTHROPIC_API_KEY configurada en el entorno de test


# --- Base de conocimiento de marcos (5.7.2 / Anexo C.1) ----------------------

def _cobertura_minima(nivel="Medio"):
    capacidades = [
        "gobierno_datos", "calidad_datos", "roles_responsabilidades", "seguridad_informacion",
        "procesos_datos", "arquitectura_datos", "metadatos_maestros", "analitica_bi",
        "riesgo_cumplimiento", "madurez_mejora",
    ]
    return {c: nivel for c in capacidades}


def _payload_version_marco(**overrides):
    payload = {
        "version": "2027",
        "estado": "vigente",
        "perfil": {
            "complejidad_adopcion": "media",
            "dependencia_tecnologica": "media",
            "foco_normativo": "medio",
            "esfuerzo_recursos": "medio",
            "permite_certificacion": False,
            "aplicable_pyme": True,
        },
        "fuentes": ["Fuente de prueba 2027."],
        "cobertura": _cobertura_minima(),
    }
    payload.update(overrides)
    return payload


def test_listar_marcos_incluye_los_seis_marcos_semilla(client, auth_headers):
    r = client.get("/marcos", headers=auth_headers)
    assert r.status_code == 200
    ids = {m["id"] for m in r.json()}
    assert ids == {"dama_dmbok", "dcam", "cobit2019", "iso8000", "iso27001", "dmm"}


def test_listar_versiones_marco_requiere_admin(client, auth_headers):
    client.post(
        "/usuarios",
        json={"email": "consultor-marcos@tesis.local", "nombre": "Consultor Marcos", "password": "Clave1234!", "rol": "CONSULTANT"},
        headers=auth_headers,
    )
    login = client.post("/auth/login", json={"email": "consultor-marcos@tesis.local", "password": "Clave1234!"})
    consultor_headers = {"Authorization": f"Bearer {login.json()['token']}"}
    r = client.get("/marcos/dama_dmbok/versiones", headers=consultor_headers)
    assert r.status_code == 403


def test_listar_versiones_marco(client, auth_headers):
    r = client.get("/marcos/dama_dmbok/versiones", headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["marco"]["id"] == "dama_dmbok"
    assert len(body["versiones"]) == 1
    assert body["versiones"][0]["estado"] == "vigente"
    assert len(body["versiones"][0]["cobertura"]) == 10


def test_incorporar_version_marco_no_altera_la_anterior(client, auth_headers):
    antes = client.get("/marcos/dama_dmbok/versiones", headers=auth_headers).json()
    version_anterior_id = antes["versiones"][0]["id"]

    r = client.post("/marcos/dama_dmbok/versiones", json=_payload_version_marco(), headers=auth_headers)
    assert r.status_code == 201
    nueva_id = r.json()["id"]
    assert r.json()["version"] == "2027"

    despues = client.get("/marcos/dama_dmbok/versiones", headers=auth_headers).json()
    assert len(despues["versiones"]) == 2
    anterior = next(v for v in despues["versiones"] if v["id"] == version_anterior_id)
    nueva = next(v for v in despues["versiones"] if v["id"] == nueva_id)
    assert anterior["estado"] == "discontinuada"  # se demueve automáticamente
    assert nueva["estado"] == "vigente"
    assert anterior["version"] == "2.ª edición"  # su propia caracterización no cambió


def test_incorporar_version_requiere_fuentes(client, auth_headers):
    r = client.post("/marcos/dama_dmbok/versiones", json=_payload_version_marco(fuentes=[]), headers=auth_headers)
    assert r.status_code == 422


def test_incorporar_version_requiere_cobertura_completa(client, auth_headers):
    cobertura_incompleta = _cobertura_minima()
    del cobertura_incompleta["gobierno_datos"]
    r = client.post("/marcos/dama_dmbok/versiones", json=_payload_version_marco(cobertura=cobertura_incompleta), headers=auth_headers)
    assert r.status_code == 422


def test_incorporar_version_marco_inexistente(client, auth_headers):
    r = client.post("/marcos/no_existe/versiones", json=_payload_version_marco(), headers=auth_headers)
    assert r.status_code == 404


def test_corregir_version_marco_conserva_historial(client, auth_headers):
    versiones = client.get("/marcos/dcam/versiones", headers=auth_headers).json()["versiones"]
    version_id = versiones[0]["id"]

    r = client.patch(f"/marcos/versiones/{version_id}", json={"esfuerzo_recursos": "medio"}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["perfil_adopcion"]["esfuerzo_recursos"] == "medio"

    hist = client.get(f"/marcos/versiones/{version_id}/correcciones", headers=auth_headers).json()
    assert hist[0]["campo"] == "esfuerzo_recursos"
    assert hist[0]["valor_anterior"] == "alto"
    assert hist[0]["valor_nuevo"] == "medio"


def test_corregir_version_no_puede_dejar_fuentes_vacias(client, auth_headers):
    versiones = client.get("/marcos/dcam/versiones", headers=auth_headers).json()["versiones"]
    version_id = versiones[0]["id"]
    r = client.patch(f"/marcos/versiones/{version_id}", json={"fuentes": []}, headers=auth_headers)
    assert r.status_code == 422


def test_corregir_version_marco_inexistente(client, auth_headers):
    r = client.patch("/marcos/versiones/no_existe", json={"esfuerzo_recursos": "alto"}, headers=auth_headers)
    assert r.status_code == 404


def test_corregir_version_sin_cambios(client, auth_headers):
    versiones = client.get("/marcos/dmm/versiones", headers=auth_headers).json()["versiones"]
    version_id = versiones[0]["id"]
    r = client.patch(f"/marcos/versiones/{version_id}", json={}, headers=auth_headers)
    assert r.status_code == 422


def test_evaluacion_usa_version_corregida_del_marco(client, auth_headers):
    """Una corrección sobre la versión vigente de un marco se refleja en
    evaluaciones procesadas después (no en las ya calculadas)."""
    versiones = client.get("/marcos/iso8000/versiones", headers=auth_headers).json()["versiones"]
    version_id = versiones[0]["id"]
    cobertura_nueva = _cobertura_minima("Alto")
    r = client.patch(f"/marcos/versiones/{version_id}", json={"cobertura": cobertura_nueva}, headers=auth_headers)
    assert r.status_code == 200

    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Marco Corregido"), headers=auth_headers).json()
    resultado = _completar_y_finalizar(client, auth_headers, org["id"])
    iso8000 = next(r for r in resultado["resultado"]["ranking"] if r["marco_id"] == "iso8000")
    assert all(v == "Alto" for v in iso8000["cobertura_capacidades_prioritarias"].values())


# --- Validación del consultor: aprobar / observar / informe en PDF (RF-15/16) -


def test_aprobar_evaluacion_queda_como_validada(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Aprobar"), headers=auth_headers).json()
    ev = _completar_y_finalizar(client, auth_headers, org["id"])
    assert ev["estado"] == "pendiente_validacion"

    r = client.post(f"/evaluaciones/{ev['id']}/validar", json={"decision": "aprobar"}, headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["estado"] == "aprobado"
    assert data["estado_label"] == "Validada"  # distinto de "Finalizada" (pendiente_validacion)


def test_informe_pdf_requiere_evaluacion_aprobada(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org PDF Pendiente"), headers=auth_headers).json()
    ev = _completar_y_finalizar(client, auth_headers, org["id"])

    r = client.get(f"/evaluaciones/{ev['id']}/informe/pdf", headers=auth_headers)
    assert r.status_code == 409

    client.post(f"/evaluaciones/{ev['id']}/validar", json={"decision": "aprobar"}, headers=auth_headers)
    r = client.get(f"/evaluaciones/{ev['id']}/informe/pdf", headers=auth_headers)
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content.startswith(b"%PDF")


def test_observar_permite_volver_a_editar_y_recalcula_limpiando_resultado(client, auth_headers):
    org = client.post("/organizaciones", json=_payload_organizacion(nombre="Org Observar"), headers=auth_headers).json()
    ev = _completar_y_finalizar(client, auth_headers, org["id"])
    assert ev["resultado"] is not None

    r = client.post(f"/evaluaciones/{ev['id']}/validar", json={"decision": "observar"}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "observado_reproceso"

    # El diagnóstico (brechas) vuelve a ser editable en este estado.
    capacidades = client.get("/capacidades", headers=auth_headers).json()
    respuestas = [{"capacidad_id": c["id"], "nivel_actual": 2} for c in capacidades]
    objetivos = [{"capacidad_id": c["id"], "nivel_objetivo": 4} for c in capacidades]
    r = client.patch(
        f"/evaluaciones/{ev['id']}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos}, headers=auth_headers
    )
    assert r.status_code == 200

    # Al recalcular la ponderación, el resultado y la validación anteriores quedan limpios.
    r = client.post(f"/evaluaciones/{ev['id']}/calcular-pesos", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["estado"] == "ponderacion_pendiente"
    assert data["resultado"] is None
    assert data["observaciones_validacion"] is None
