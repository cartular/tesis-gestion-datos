"""Módulo Ajustes (incremento, punto 9). Sin lógica metodológica todavía:
solo informa qué hay disponible y deja preparada la navegación."""
import streamlit as st


def render():
    st.title("Ajustes")
    st.info(
        "Este módulo todavía no tiene funcionalidad propia en este incremento. "
        "Quedó preparado para incorporar, en próximos incrementos: gestión de usuarios y roles, "
        "administración de la base de conocimiento de marcos, y umbrales de configuración "
        "(por ejemplo, los tramos de tamaño de organización)."
    )
    st.caption(f"Sesión de: {st.session_state.get('usuario', {}).get('nombre', '—')}")
