"""Pantalla de acceso (incremento, punto 1)."""
import streamlit as st

from ui.common import api_ok, esta_autenticado
from app.db.seed import entorno_es_demo, DEMO_EMAIL, DEMO_PASSWORD


def render():
    st.title("Sistema de apoyo a la selección de marcos de gestión de datos")
    st.caption("Iniciá sesión para continuar.")

    _, col, _ = st.columns([1, 1.4, 1])
    with col:
        with st.form("form_login"):
            email = st.text_input("Correo o nombre de usuario")
            password = st.text_input("Contraseña", type="password")
            enviar = st.form_submit_button("Iniciar sesión", use_container_width=True, type="primary")

        if entorno_es_demo():
            st.info(f"Ayuda (solo entornos de desarrollo/demo): usuario **{DEMO_EMAIL}**, contraseña **{DEMO_PASSWORD}**")

        if enviar:
            if not email or not password:
                st.error("Ingresá correo y contraseña.")
            else:
                with st.spinner("Verificando credenciales..."):
                    data = api_ok("POST", "/auth/login", json={"email": email.strip(), "password": password})
                if data is not None:
                    st.session_state["token"] = data["token"]
                    st.session_state["usuario"] = data["usuario"]
                    st.rerun()
