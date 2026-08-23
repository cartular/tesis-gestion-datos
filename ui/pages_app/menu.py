"""Menú principal modular (incremento, punto 2), siguiendo el diseño
"Herramienta de Marcos" (Claude Design), recoloreado en tonos azules."""
import streamlit as st

from ui.theme import ACCENT, ACCENT_2, NEUTRAL, icon_circle_html

MODULOS = [
    {"icono": "organizaciones", "bg": ACCENT[200], "fg": ACCENT[800], "titulo": "Organizaciones",
     "descripcion": "Registro, búsqueda y perfil de las organizaciones evaluadas.", "pagina": "organizaciones"},
    {"icono": "evaluaciones", "bg": ACCENT_2[200], "fg": ACCENT_2[800], "titulo": "Evaluaciones",
     "descripcion": "Diagnóstico de capacidades, resultados consolidados y validación.", "pagina": "evaluaciones"},
    {"icono": "marcos", "bg": NEUTRAL[200], "fg": NEUTRAL[800], "titulo": "Marcos",
     "descripcion": "Base de conocimiento de los seis marcos caracterizados.", "pagina": "marcos"},
    {"icono": "ajustes", "bg": NEUTRAL[200], "fg": NEUTRAL[800], "titulo": "Ajustes",
     "descripcion": "Configuración de la herramienta.", "pagina": "ajustes"},
]

_CSS = f"""
<style>
.modulo-card {{
    border: 1px solid color-mix(in srgb, {NEUTRAL[900]} 10%, transparent);
    border-radius: 28px;
    padding: 26px;
    background: white;
    box-shadow: var(--shadow-sm);
    height: 100%;
    transition: box-shadow .18s ease, transform .18s ease;
}}
.modulo-card:hover {{ box-shadow: var(--shadow-md); transform: translateY(-2px); }}
.modulo-card .titulo {{ font-family: var(--font-heading); font-weight: 600; font-size: 20px; margin-top: 14px; }}
.modulo-card .descripcion {{ font-size: 13px; opacity: 0.75; margin-top: 6px; min-height: 36px; }}
</style>
"""


def render():
    st.markdown(_CSS, unsafe_allow_html=True)
    usuario = st.session_state.get("usuario", {})
    nombre = usuario.get("nombre", "").split()[0] if usuario.get("nombre") else "consultor/a"
    st.title(f"Buen día, {nombre}.")
    st.caption("Elegí un módulo para continuar con el proceso de evaluación y recomendación.")
    st.write("")

    columnas = st.columns(4)
    for col, modulo in zip(columnas, MODULOS):
        with col:
            st.markdown(
                f"""<div class="modulo-card">
                    {icon_circle_html(modulo['icono'], modulo['bg'], modulo['fg'])}
                    <div class="titulo">{modulo['titulo']}</div>
                    <div class="descripcion">{modulo['descripcion']}</div>
                </div>""",
                unsafe_allow_html=True,
            )
            st.write("")
            if st.button(f"Abrir {modulo['titulo']}", key=f"abrir_{modulo['pagina']}", use_container_width=True):
                st.session_state["pagina_activa"] = modulo["pagina"]
                st.rerun()
