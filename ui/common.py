"""
Utilidades compartidas por todas las páginas de la interfaz (incremento:
acceso, menú modular, organizaciones, evaluaciones).

Centraliza la comunicación con la API (siempre con el token de sesión) y el
manejo de la sesión de usuario en `st.session_state`, para que cada página
no repita esa lógica.
"""
import os

import requests
import streamlit as st

API_URL = os.environ.get("API_URL", "http://localhost:8000")

NIVEL_MADUREZ_LABELS = {
    1: "1 - Inicial",
    2: "2 - Repetible",
    3: "3 - Definido",
    4: "4 - Gestionado",
    5: "5 - Optimizado",
}
NIVEL_MADUREZ_DESCRIPCIONES = {
    1: "La capacidad es inexistente o se realiza de forma informal, reactiva y dependiente de personas.",
    2: "Existen prácticas parciales o recurrentes, pero no están estandarizadas en toda la organización.",
    3: "Existen procesos, roles y criterios documentados y aplicados de manera relativamente consistente.",
    4: "La capacidad se mide, controla, revisa y mejora mediante responsables e indicadores.",
    5: "La capacidad está integrada a la estrategia, se mejora continuamente y se apoya en automatización o evidencia sistemática cuando corresponde.",
}

ENTORNO_TECNOLOGICO_LABELS = {
    1: "1 - Inicial",
    2: "2 - Básico",
    3: "3 - Estandarizado",
    4: "4 - Integrado",
    5: "5 - Avanzado",
}
ENTORNO_TECNOLOGICO_DESCRIPCIONES = {
    1: "Predominan tareas manuales, archivos aislados y herramientas sin integración.",
    2: "Existen sistemas digitales, pero funcionan de forma fragmentada y con integraciones limitadas.",
    3: "Los sistemas principales están identificados, existen procedimientos definidos y algunas integraciones estables.",
    4: "Existe interoperabilidad entre sistemas, automatización relevante, controles consistentes y una arquitectura tecnológica gestionada.",
    5: "Existe una plataforma tecnológica escalable, automatización extensa, monitoreo, integración gobernada y capacidades avanzadas de datos o analítica.",
}

PRIORIDADES_CATALOGO = [
    "mejorar la calidad de los datos",
    "fortalecer la gobernanza",
    "asegurar el cumplimiento normativo",
    "mejorar la seguridad y privacidad",
    "integrar sistemas y fuentes de datos",
    "mejorar la disponibilidad y accesibilidad",
    "optimizar la toma de decisiones",
    "desarrollar capacidades analíticas",
    "reducir costos e ineficiencias",
    "definir roles y responsabilidades",
    "gestionar datos maestros",
    "modernizar la arquitectura de datos",
    "otra",
]


def esta_autenticado() -> bool:
    return bool(st.session_state.get("token"))


def cerrar_sesion():
    # Se limpia todo el estado de navegación (módulo activo, organización u
    # evaluación abierta, borradores de formularios) al cerrar sesión, para
    # que el próximo inicio de sesión arranque en el menú principal.
    for clave in list(st.session_state.keys()):
        st.session_state.pop(clave, None)


def _headers() -> dict:
    token = st.session_state.get("token")
    return {"Authorization": f"Bearer {token}"} if token else {}


def api(metodo: str, path: str, **kwargs) -> requests.Response:
    """
    Wrapper de requests que adjunta el token de sesión y, ante un 401 en una
    ruta protegida, cierra la sesión local para forzar la vuelta al login
    (la API es la que realmente protege cada ruta; esto solo mantiene la UI
    consistente). No aplica a /auth/login: ahí un 401 es "credenciales
    inválidas", no "la sesión expiró", y debe poder mostrarse como error en
    el propio formulario en lugar de disparar un rerun silencioso.
    """
    url = f"{API_URL}{path}"
    resp = requests.request(metodo, url, headers=_headers(), timeout=15, **kwargs)
    if resp.status_code == 401 and path != "/auth/login":
        cerrar_sesion()
        st.rerun()
    return resp


def api_ok(metodo: str, path: str, **kwargs) -> dict | None:
    """Igual que `api`, pero además muestra el error y devuelve None si no fue 2xx."""
    try:
        resp = api(metodo, path, **kwargs)
    except requests.exceptions.RequestException:
        st.error(f"No se pudo conectar con la API en {API_URL}. Iniciala con: uvicorn app.api.main:app --reload")
        return None
    if resp.status_code >= 300:
        try:
            detalle = resp.json()
            mensaje = detalle.get("mensaje") or detalle.get("error") or str(detalle)
        except ValueError:
            mensaje = resp.text
        st.error(mensaje)
        return None
    return resp.json()


def sidebar_usuario():
    usuario = st.session_state.get("usuario")
    if usuario:
        with st.sidebar:
            st.markdown(f"**{usuario['nombre']}**  \n_{usuario['email']}_")
            if st.button("Cerrar sesión", use_container_width=True):
                cerrar_sesion()
                st.rerun()
