"""Módulo Organizaciones (incremento, punto 3 y 4)."""
from datetime import datetime

import streamlit as st

from ui.common import (
    ENTORNO_TECNOLOGICO_DESCRIPCIONES,
    ENTORNO_TECNOLOGICO_LABELS,
    PRIORIDADES_CATALOGO,
    api,
    api_ok,
)
from ui.theme import tag_estado


def _volver(vista="inicial"):
    st.session_state["org_vista"] = vista
    st.rerun()


# ---------------------------------------------------------------------------
# Pantalla inicial del módulo: dos acciones diferenciadas (punto 3)
# ---------------------------------------------------------------------------

def _render_inicial():
    st.title("Organizaciones")
    col1, col2 = st.columns(2)
    with col1:
        st.markdown("### Buscar organizaciones")
        st.caption("Ver el listado de organizaciones ya registradas.")
        if st.button("🔎 Buscar organizaciones", use_container_width=True):
            _volver("buscar")
    with col2:
        st.markdown("### Registrar organización")
        st.caption("Cargar una organización nueva.")
        if st.button("➕ Registrar organización", use_container_width=True):
            _volver("registrar")


# ---------------------------------------------------------------------------
# Buscar organizaciones (punto 3.1)
# ---------------------------------------------------------------------------

def _render_buscar():
    if st.button("← Volver"):
        _volver("inicial")
    st.title("Buscar organizaciones")

    col1, col2, col3, col4 = st.columns(4)
    with col1:
        busqueda = st.text_input("Nombre", key="org_filtro_nombre")
    with col2:
        pais = st.text_input("País", key="org_filtro_pais")
    with col3:
        localidad = st.text_input("Localidad", key="org_filtro_localidad")
    with col4:
        sector = st.text_input("Sector / rubro", key="org_filtro_sector")

    col_orden, col_pag = st.columns([1, 3])
    with col_orden:
        orden = st.selectbox("Ordenar por", ["nombre", "creado_en", "pais"], key="org_orden")
    pagina = st.session_state.get("org_pagina", 1)

    params = {"orden": orden, "pagina": pagina, "tamano_pagina": 10}
    if busqueda:
        params["busqueda"] = busqueda
    if pais:
        params["pais"] = pais
    if localidad:
        params["localidad"] = localidad
    if sector:
        params["sector"] = sector

    with st.spinner("Buscando..."):
        data = api_ok("GET", "/organizaciones", params=params)
    if data is None:
        return

    if data["total"] == 0:
        st.info("Todavía no hay organizaciones registradas con esos criterios. Probá con otros filtros o registrá una nueva.")
        return

    st.caption(f"{data['total']} organización(es) encontrada(s).")
    for org in data["items"]:
        with st.container(border=True):
            c1, c2, c3 = st.columns([3, 2, 1])
            with c1:
                st.markdown(f"**{org['nombre']}**  \n{org['sector']} · {org['categoria_tamano']}")
            with c2:
                ultima = org["ultima_evaluacion"]
                ultima_fmt = datetime.fromisoformat(ultima).strftime("%Y-%m-%d") if ultima else "sin evaluaciones"
                st.markdown(f"{org['localidad']}, {org['pais']}  \n{org['evaluaciones_count']} evaluación(es) · última: {ultima_fmt}")
            with c3:
                if st.button("Ver perfil", key=f"ver_{org['id']}", use_container_width=True):
                    st.session_state["org_id_actual"] = org["id"]
                    _volver("perfil")

    total_paginas = max(1, -(-data["total"] // 10))
    if total_paginas > 1:
        nueva_pagina = st.number_input("Página", min_value=1, max_value=total_paginas, value=pagina, step=1)
        if nueva_pagina != pagina:
            st.session_state["org_pagina"] = nueva_pagina
            st.rerun()


# ---------------------------------------------------------------------------
# Registrar organización (punto 3.2)
# ---------------------------------------------------------------------------

def _render_registrar():
    if st.button("← Volver"):
        _volver("inicial")
    st.title("Registrar organización")

    borrador = st.session_state.setdefault("org_form_borrador", {})
    duplicados = st.session_state.get("org_duplicados")

    if duplicados:
        st.warning(
            "Ya existe una organización con nombre, país y localidad similares. "
            "Revisala antes de continuar, o confirmá que igual querés crear esta."
        )
        for d in duplicados:
            c1, c2 = st.columns([4, 1])
            with c1:
                st.write(f"**{d['nombre']}** — {d['localidad']}, {d['pais']}")
            with c2:
                if st.button("Ver esa organización", key=f"ver_dup_{d['id']}"):
                    st.session_state["org_id_actual"] = d["id"]
                    st.session_state.pop("org_duplicados", None)
                    st.session_state.pop("org_form_borrador", None)
                    _volver("perfil")

    with st.form("form_registrar_organizacion"):
        st.markdown("#### Identificación")
        c1, c2 = st.columns(2)
        with c1:
            nombre = st.text_input("Nombre de la organización *", value=borrador.get("nombre", ""), key="org_nombre")
        with c2:
            sector = st.text_input("Sector o rubro de actividad *", value=borrador.get("sector", ""), key="org_sector")

        st.markdown("#### Contacto")
        st.caption("Se requiere al menos uno de los dos: teléfono o correo electrónico.")
        c1, c2 = st.columns(2)
        with c1:
            telefono = st.text_input("Teléfono (con prefijo internacional)", value=borrador.get("telefono", ""), key="org_telefono")
        with c2:
            email = st.text_input("Correo electrónico", value=borrador.get("email", ""), key="org_email")

        st.markdown("#### Ubicación")
        c1, c2, c3 = st.columns(3)
        with c1:
            pais = st.text_input("País *", value=borrador.get("pais", ""), key="org_pais")
        with c2:
            localidad = st.text_input("Localidad / ciudad *", value=borrador.get("localidad", ""), key="org_localidad")
        with c3:
            codigo_postal = st.text_input("Código postal *", value=borrador.get("codigo_postal", ""), key="org_cp")

        st.markdown("#### Contexto organizacional")
        nivel_regulacion = st.selectbox(
            "Nivel de regulación aplicable",
            ["bajo", "medio", "alto"],
            index=["bajo", "medio", "alto"].index(borrador.get("nivel_regulacion", "medio")),
            key="org_nivel_regulacion",
        )

        st.markdown("#### Entorno tecnológico")
        with st.expander("Ver descripción de cada nivel"):
            for nivel, label in ENTORNO_TECNOLOGICO_LABELS.items():
                st.markdown(f"**{label}** — {ENTORNO_TECNOLOGICO_DESCRIPCIONES[nivel]}")
        entorno_nivel = st.select_slider(
            "Nivel de desarrollo del entorno tecnológico",
            options=[1, 2, 3, 4, 5],
            value=borrador.get("entorno_tecnologico_nivel", 2),
            format_func=lambda v: ENTORNO_TECNOLOGICO_LABELS[v],
            help="Escala ordinal de complejidad/consolidación tecnológica; no es una medición exacta ni sustituye el relevamiento profesional.",
            key="org_entorno_nivel",
        )
        entorno_descripcion = st.text_area(
            "Descripción del entorno tecnológico (opcional)",
            value=borrador.get("entorno_tecnologico_descripcion", ""),
            placeholder="Sistemas principales, infraestructura, nube, integraciones u otras observaciones.",
            key="org_entorno_descripcion",
        )

        st.markdown("#### Tamaño de la organización")
        cantidad_personas = st.number_input(
            "Cantidad aproximada de personas *", min_value=1, step=1, value=borrador.get("cantidad_personas", 10),
            key="org_cantidad_personas",
        )
        st.caption(
            "Se deriva automáticamente una categoría operativa (micro/pequeña/mediana/grande) "
            "usada por la herramienta para contextualizar la complejidad organizacional — no es una clasificación legal ni fiscal."
        )

        st.markdown("#### Prioridades estratégicas")
        st.caption("Seleccioná hasta 5, en orden de importancia.")
        seleccionadas = st.multiselect(
            "Prioridades", PRIORIDADES_CATALOGO, default=borrador.get("prioridades_texto", []), max_selections=5,
            key="org_prioridades_sel",
        )
        prioridades_detalle = []
        for i, texto in enumerate(seleccionadas, start=1):
            c1, c2 = st.columns([2, 1])
            with c1:
                desc = st.text_input(
                    f"Descripción de '{texto}'" + (" *" if texto == "otra" else " (opcional)"),
                    key=f"prioridad_desc_{i}",
                )
            with c2:
                horizonte = st.selectbox(
                    "Horizonte", ["", "corto", "mediano", "largo"], key=f"prioridad_horizonte_{i}"
                )
            prioridades_detalle.append(
                {"texto": texto, "orden": i, "descripcion": desc or None, "horizonte": horizonte or None}
            )

        col_a, col_b = st.columns(2)
        with col_a:
            cancelar = st.form_submit_button("Cancelar", use_container_width=True)
        with col_b:
            enviar = st.form_submit_button("Guardar organización", type="primary", use_container_width=True)

    if cancelar:
        st.session_state.pop("org_form_borrador", None)
        st.session_state.pop("org_duplicados", None)
        _volver("inicial")

    if enviar:
        errores = []
        if not nombre.strip():
            errores.append("El nombre es obligatorio.")
        if not sector.strip():
            errores.append("El sector o rubro es obligatorio.")
        if not pais.strip() or not localidad.strip() or not codigo_postal.strip():
            errores.append("País, localidad y código postal son obligatorios.")
        if not telefono.strip() and not email.strip():
            errores.append("Ingresá al menos un dato de contacto: teléfono o correo.")
        for p in prioridades_detalle:
            if p["texto"] == "otra" and not p["descripcion"]:
                errores.append("La prioridad 'otra' requiere una descripción.")

        if errores:
            for e in errores:
                st.error(e)
            st.session_state["org_form_borrador"] = {
                "nombre": nombre, "sector": sector, "telefono": telefono, "email": email,
                "pais": pais, "localidad": localidad, "codigo_postal": codigo_postal,
                "nivel_regulacion": nivel_regulacion, "entorno_tecnologico_nivel": entorno_nivel,
                "entorno_tecnologico_descripcion": entorno_descripcion, "cantidad_personas": cantidad_personas,
                "prioridades_texto": seleccionadas,
            }
            return

        payload = {
            "nombre": nombre.strip(),
            "sector": sector.strip(),
            "nivel_regulacion": nivel_regulacion,
            "pais": pais.strip(),
            "localidad": localidad.strip(),
            "codigo_postal": codigo_postal.strip(),
            "telefono": telefono.strip() or None,
            "email": email.strip() or None,
            "entorno_tecnologico_nivel": entorno_nivel,
            "entorno_tecnologico_descripcion": entorno_descripcion.strip() or None,
            "cantidad_personas": int(cantidad_personas),
            "prioridades": prioridades_detalle,
        }
        resp = api("POST", "/organizaciones", json=payload)
        if resp.status_code == 201:
            st.session_state.pop("org_form_borrador", None)
            st.session_state.pop("org_duplicados", None)
            st.session_state["org_id_actual"] = resp.json()["id"]
            st.success("Organización registrada correctamente.")
            _volver("perfil")
        elif resp.status_code == 409 and resp.json().get("error") == "posible_duplicado":
            st.session_state["org_duplicados"] = resp.json()["coincidencias"]
            st.session_state["org_form_borrador"] = {**payload, "prioridades_texto": seleccionadas}
            st.rerun()
        else:
            try:
                st.error(resp.json().get("error", resp.text))
            except ValueError:
                st.error(resp.text)


# ---------------------------------------------------------------------------
# Perfil de organización (punto 4) + evaluaciones (punto 5)
# ---------------------------------------------------------------------------

def _render_perfil():
    org_id = st.session_state.get("org_id_actual")
    if not org_id:
        _volver("buscar")
        return

    if st.button("← Volver al listado"):
        _volver("buscar")

    org = api_ok("GET", f"/organizaciones/{org_id}")
    if org is None:
        return

    st.title(org["nombre"])
    tabs = st.tabs(["General", "Contacto", "Ubicación", "Contexto y entorno", "Prioridades", "Evaluaciones"])

    with tabs[0]:
        st.write(f"**Sector / rubro:** {org['sector']}")
        st.write(f"**Tamaño:** {org['categoria_tamano']} ({org['cantidad_personas']} personas aprox.)")
        st.write(f"**Creada:** {org['creado_en'][:10]}")
        if org["actualizado_en"]:
            st.write(f"**Última modificación:** {org['actualizado_en'][:10]}")

    with tabs[1]:
        st.write(f"**Teléfono:** {org['telefono'] or '—'}")
        st.write(f"**Correo:** {org['email'] or '—'}")

    with tabs[2]:
        st.write(f"**País:** {org['pais']}")
        st.write(f"**Localidad:** {org['localidad']}")
        st.write(f"**Código postal:** {org['codigo_postal']}")

    with tabs[3]:
        st.write(f"**Nivel de regulación:** {org['nivel_regulacion']}")
        st.write(f"**Entorno tecnológico:** {org['entorno_tecnologico_label']}")
        st.caption(ENTORNO_TECNOLOGICO_DESCRIPCIONES[org["entorno_tecnologico_nivel"]])
        if org["entorno_tecnologico_descripcion"]:
            st.write(org["entorno_tecnologico_descripcion"])

    with tabs[4]:
        if not org["prioridades"]:
            st.info("No se registraron prioridades estratégicas.")
        for p in org["prioridades"]:
            linea = f"**{p['orden']}. {p['texto']}**"
            if p["horizonte"]:
                linea += f" ({p['horizonte']} plazo)"
            st.write(linea)
            if p["descripcion"]:
                st.caption(p["descripcion"])

    with tabs[5]:
        evals = api_ok("GET", f"/organizaciones/{org_id}/evaluaciones")
        if evals is None:
            return
        activa = next((e for e in evals if e["estado_label"] in ("Borrador", "En progreso")), None)
        if activa is None:
            if st.button("🆕 Iniciar nueva evaluación", type="primary"):
                resp = api("POST", "/evaluaciones", json={"organizacion_id": org_id})
                if resp.status_code == 201:
                    st.session_state["ev_id_actual"] = resp.json()["id"]
                    st.session_state["pagina_activa"] = "evaluaciones"
                    st.session_state["ev_vista"] = "detalle"
                    st.rerun()
                elif resp.status_code == 409:
                    st.warning(resp.json().get("mensaje"))
        else:
            st.info(f"Ya hay una evaluación en curso ({activa['estado_label']}, {activa['progreso_pct']}% completada).")
            if st.button("▶️ Continuar evaluación", type="primary"):
                st.session_state["ev_id_actual"] = activa["id"]
                st.session_state["pagina_activa"] = "evaluaciones"
                st.session_state["ev_vista"] = "detalle"
                st.rerun()

        st.divider()
        if not evals:
            st.info("Esta organización todavía no tiene evaluaciones.")
        for ev in evals:
            with st.container(border=True):
                c1, c2, c3 = st.columns([2, 2, 1])
                with c1:
                    st.markdown(f"**{ev['id']}**  {tag_estado(ev['estado_label'])}", unsafe_allow_html=True)
                with c2:
                    st.write(f"Progreso: {ev['progreso_pct']}% · creada {ev['creado_en'][:10]}")
                with c3:
                    etiqueta = "Continuar evaluación" if ev["estado_label"] in ("Borrador", "En progreso") else "Consultar resultados"
                    if st.button(etiqueta, key=f"eval_{ev['id']}"):
                        st.session_state["ev_id_actual"] = ev["id"]
                        st.session_state["pagina_activa"] = "evaluaciones"
                        st.session_state["ev_vista"] = "detalle"
                        st.rerun()


def render():
    vista = st.session_state.get("org_vista", "inicial")
    if vista == "buscar":
        _render_buscar()
    elif vista == "registrar":
        _render_registrar()
    elif vista == "perfil":
        _render_perfil()
    else:
        _render_inicial()
