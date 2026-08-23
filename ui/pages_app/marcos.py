"""Módulo Marcos (incremento, punto 9): consulta de la base de conocimiento
ya existente (RF-03). No modifica el ranking ni la recomendación."""
import streamlit as st

from ui.common import api_ok


def render():
    st.title("Marcos")
    st.caption("Base de conocimiento de marcos de gestión y gobernanza de datos.")

    marcos = api_ok("GET", "/marcos")
    if marcos is None:
        return
    if not marcos:
        st.info("Todavía no hay marcos cargados en la base de conocimiento.")
        return

    for m in marcos:
        with st.container(border=True):
            st.markdown(f"### {m['nombre']} — versión {m['version_vigente']}")
            st.caption(m["tipo"])
            st.write(m["descripcion_breve"])

    st.info(
        "La comparación, el ranking y la recomendación de marcos se generan dentro de una evaluación "
        "(módulo Evaluaciones); no se modifican desde acá."
    )
