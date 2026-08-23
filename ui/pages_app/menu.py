"""Menú principal modular (incremento, punto 2), inspirado visualmente en el
selector de aplicaciones de Odoo: cuatro tarjetas de módulo, sin reutilizar
ningún recurso gráfico de Odoo."""
import streamlit as st

MODULOS = [
    {"icono": "🏢", "titulo": "Organizaciones", "descripcion": "Buscar o registrar organizaciones evaluadas.", "pagina": "organizaciones"},
    {"icono": "📋", "titulo": "Evaluaciones", "descripcion": "Todas las evaluaciones a las que tenés acceso.", "pagina": "evaluaciones"},
    {"icono": "📚", "titulo": "Marcos", "descripcion": "Base de conocimiento de marcos de gestión de datos.", "pagina": "marcos"},
    {"icono": "⚙️", "titulo": "Ajustes", "descripcion": "Configuración de la herramienta.", "pagina": "ajustes"},
]

_CSS = """
<style>
.modulo-card {
    border: 1px solid rgba(128,128,128,0.3);
    border-radius: 12px;
    padding: 1.4rem 1rem;
    text-align: center;
    height: 100%;
}
.modulo-card .icono { font-size: 2.4rem; }
.modulo-card .titulo { font-weight: 600; font-size: 1.05rem; margin-top: 0.4rem; }
.modulo-card .descripcion { font-size: 0.85rem; opacity: 0.75; margin-top: 0.3rem; }
</style>
"""


def render():
    st.title("Menú principal")
    st.caption("Elegí un módulo para continuar.")
    st.markdown(_CSS, unsafe_allow_html=True)

    columnas = st.columns(4)
    for col, modulo in zip(columnas, MODULOS):
        with col:
            st.markdown(
                f"""<div class="modulo-card">
                    <div class="icono">{modulo['icono']}</div>
                    <div class="titulo">{modulo['titulo']}</div>
                    <div class="descripcion">{modulo['descripcion']}</div>
                </div>""",
                unsafe_allow_html=True,
            )
            # Botón real (accesible por teclado) debajo de la tarjeta visual.
            if st.button(f"Abrir {modulo['titulo']}", key=f"abrir_{modulo['pagina']}", use_container_width=True):
                st.session_state["pagina_activa"] = modulo["pagina"]
                st.rerun()
