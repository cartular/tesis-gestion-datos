"""
Interfaz de demostración (Streamlit).

Incremento: acceso y usuario de demostración, menú principal modular,
gestión básica de organizaciones y evaluaciones con guardado parcial.

Reproduce el flujo pedido:

  Login -> Menú principal -> Organizaciones -> Buscar o registrar
  organización -> Perfil de la organización -> Iniciar, consultar o
  continuar una evaluación.

Se comunica con la API (app/api/main.py) vía HTTP, siempre con el token de
sesión (ver ui/common.py); no contiene lógica de negocio propia. Ejecutar
con: streamlit run ui/streamlit_app.py (requiere que la API esté corriendo
en API_URL, ver README).
"""
import os
import sys

# Streamlit agrega al sys.path la carpeta del script (ui/), no su padre.
# Se inserta explícitamente la raíz del proyecto para poder importar tanto
# `ui.*` (este paquete) como `app.*` (el núcleo de dominio y la API).
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import streamlit as st

from ui.common import esta_autenticado, sidebar_usuario
from ui.pages_app import ajustes, evaluaciones, login, marcos, menu, organizaciones
from ui.theme import inyectar_tema

st.set_page_config(page_title="Selección de marcos de gestión de datos", layout="wide")
inyectar_tema()

# --- Protección de rutas internas: sin sesión válida, solo se ve el login ---
# (la limpieza de estado de navegación al cerrar sesión vive en
# ui.common.cerrar_sesion, no acá: hacerlo en cada render sin autenticar
# borraría también las claves internas de los widgets de este formulario,
# impidiendo que el clic en "Iniciar sesión" se procese.)
if not esta_autenticado():
    login.render()
    st.stop()

PAGINAS = {
    "menu": ("Menú principal", "🔳", menu),
    "organizaciones": ("Organizaciones", "🏢", organizaciones),
    "evaluaciones": ("Evaluaciones", "📋", evaluaciones),
    "marcos": ("Marcos", "📚", marcos),
    "ajustes": ("Ajustes", "⚙️", ajustes),
}

pagina_activa = st.session_state.get("pagina_activa", "menu")
if pagina_activa not in PAGINAS:
    pagina_activa = "menu"

with st.sidebar:
    st.markdown(
        "<div style='display:flex; align-items:center; gap:10px; padding:4px 4px 18px;'>"
        "<div style='width:30px; height:30px; border-radius:50%; background:var(--color-accent);'></div>"
        "<span style='font-family:var(--font-heading); font-weight:600; font-size:16px;'>Marcos de datos</span>"
        "</div>",
        unsafe_allow_html=True,
    )
    for clave, (etiqueta, emoji, _) in PAGINAS.items():
        tipo = "primary" if clave == pagina_activa else "secondary"
        if st.button(f"{emoji}  {etiqueta}", key=f"nav_{clave}", use_container_width=True, type=tipo):
            st.session_state["pagina_activa"] = clave
            # Al cambiar de módulo desde el menú lateral, cada módulo vuelve
            # a su vista inicial (no a un sub-estado que haya quedado abierto).
            st.session_state.pop("org_vista", None)
            st.session_state.pop("ev_vista", None)
            st.rerun()
    st.divider()
    sidebar_usuario()

st.query_params["pagina"] = pagina_activa

_, _, modulo = PAGINAS[pagina_activa]
modulo.render()
