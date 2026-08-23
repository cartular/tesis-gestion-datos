"""Pantalla de acceso (incremento, punto 1). Panel dividido, siguiendo el
diseño "Herramienta de Marcos" exportado de Claude Design, recoloreado en
tonos azules."""
import streamlit as st

from ui.common import api_ok
from ui.theme import ACCENT, ACCENT_2, COLOR_BG, NEUTRAL
from app.db.seed import entorno_es_demo, DEMO_EMAIL, DEMO_PASSWORD

_MARCOS = ["DAMA-DMBOK", "DCAM", "COBIT 2019", "ISO 8000", "ISO/IEC 27001", "DMM"]

_HERO_CSS = f"""
<style>
.login-hero {{
  position: relative; overflow: hidden; border-radius: 32px;
  padding: 48px 40px; min-height: 460px;
  display: flex; flex-direction: column; justify-content: space-between;
  background: {ACCENT_2[900]}; color: {NEUTRAL[100]};
}}
.login-hero::before {{
  content: ""; position: absolute; width: 420px; height: 420px; border-radius: 50%;
  background: color-mix(in srgb, {COLOR_BG} 8%, transparent); right: -160px; top: -140px;
}}
.login-hero::after {{
  content: ""; position: absolute; width: 220px; height: 220px; border-radius: 50%;
  background: color-mix(in srgb, {ACCENT[500]} 30%, transparent); left: -80px; bottom: 30px;
}}
.login-brand {{ position: relative; display: flex; align-items: center; gap: 12px; }}
.login-brand-dot {{ width: 30px; height: 30px; border-radius: 50%; background: {ACCENT[400]}; }}
.login-tag {{
  display: inline-flex; padding: 4px 12px; border-radius: 999px; font-size: 12px;
  background: color-mix(in srgb, {NEUTRAL[100]} 14%, transparent);
}}
.login-demo-box {{
  margin-top: 22px; padding: 14px 18px; border-radius: 20px;
  background: {ACCENT[100]}; font-size: 13px; color: {ACCENT[800]};
}}
</style>
"""


def render():
    st.markdown(_HERO_CSS, unsafe_allow_html=True)

    col_hero, col_form = st.columns([1.05, 1], gap="large")

    with col_hero:
        tags_html = "".join(f'<span class="login-tag">{m}</span>' for m in _MARCOS)
        st.markdown(
            f"""
            <div class="login-hero">
              <div class="login-brand">
                <div class="login-brand-dot"></div>
                <span style="font-family: var(--font-heading); font-weight:600; font-size: 17px;">Marcos de datos</span>
              </div>
              <div>
                <h1 style="font-size: 36px; color: {NEUTRAL[100]}; margin-bottom: 14px; line-height:1.1;">
                  Apoyo a la decisión en la selección de marcos de gestión de datos
                </h1>
                <p style="font-size: 15px; opacity: .85; max-width: 440px;">
                  Diagnóstico de capacidades, valoración de factores de adecuación y recomendación
                  trazable de marcos, con validación profesional del consultor.
                </p>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">{tags_html}</div>
            </div>
            """,
            unsafe_allow_html=True,
        )

    with col_form:
        st.markdown("<div style='padding: 20px 8px;'>", unsafe_allow_html=True)
        st.markdown("## Iniciar sesión")
        st.caption("Acceso restringido a consultores registrados.")

        with st.form("form_login"):
            email = st.text_input("Correo electrónico institucional", placeholder="nombre@consultora.com")
            password = st.text_input("Contraseña", type="password", placeholder="••••••••••")
            enviar = st.form_submit_button("Ingresar", use_container_width=True, type="primary")

        if entorno_es_demo():
            st.markdown(
                f"<div class='login-demo-box'>Entorno de demostración: "
                f"<strong>{DEMO_EMAIL}</strong> · contraseña <strong>{DEMO_PASSWORD}</strong></div>",
                unsafe_allow_html=True,
            )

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
        st.markdown("</div>", unsafe_allow_html=True)
