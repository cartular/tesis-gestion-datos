"""Módulo Evaluaciones (incremento, puntos 6, 7 y 8)."""
from datetime import datetime

import streamlit as st

from ui.common import NIVEL_MADUREZ_DESCRIPCIONES, NIVEL_MADUREZ_LABELS, api, api_ok
from ui.theme import tag_estado


def _volver(vista="listado"):
    st.session_state["ev_vista"] = vista
    st.rerun()


# ---------------------------------------------------------------------------
# Listado global (punto 8)
# ---------------------------------------------------------------------------

def _render_listado():
    st.title("Evaluaciones")
    st.caption("Evaluaciones de todas las organizaciones a las que tenés acceso.")

    col1, col2, col3 = st.columns(3)
    with col1:
        organizacion_id = st.text_input("ID de organización (opcional)", key="ev_filtro_org")
    with col2:
        estado_filtro = st.selectbox("Estado", ["Todos", "Borrador", "En progreso", "Finalizada"], key="ev_filtro_estado")
    with col3:
        responsable = st.text_input("Responsable (ID de usuario, opcional)", key="ev_filtro_responsable")

    params = {}
    if organizacion_id:
        params["organizacion_id"] = organizacion_id
    if responsable:
        params["responsable"] = responsable

    data = api_ok("GET", "/evaluaciones", params=params)
    if data is None:
        return

    if estado_filtro != "Todos":
        data = [e for e in data if e["estado_label"] == estado_filtro]

    if not data:
        st.info("No hay evaluaciones que coincidan con los filtros.")
        return

    for ev in data:
        with st.container(border=True):
            c1, c2, c3 = st.columns([2, 2, 1])
            with c1:
                st.markdown(
                    f"**{ev.get('organizacion_nombre', ev['organizacion_id'])}**  \n{tag_estado(ev['estado_label'])}",
                    unsafe_allow_html=True,
                )
            with c2:
                actualizado = ev["actualizado_en"] or ev["creado_en"]
                st.write(f"Progreso: {ev['progreso_pct']}% · última modificación: {actualizado[:10]}")
            with c3:
                etiqueta = "Continuar" if ev["estado_label"] in ("Borrador", "En progreso") else "Consultar"
                if st.button(etiqueta, key=f"global_{ev['id']}"):
                    st.session_state["ev_id_actual"] = ev["id"]
                    _volver("detalle")


# ---------------------------------------------------------------------------
# Detalle de evaluación: sliders (punto 6), guardado y continuidad (punto 7)
# ---------------------------------------------------------------------------

def _guardar_parcial(ev_id, respuestas, objetivos):
    resp = api(
        "PATCH",
        f"/evaluaciones/{ev_id}/respuestas",
        json={"respuestas": respuestas, "objetivos": objetivos},
    )
    return resp


def _render_detalle():
    ev_id = st.session_state.get("ev_id_actual")
    if not ev_id:
        _volver("listado")
        return

    if st.button("← Volver al listado"):
        _volver("listado")

    ev = api_ok("GET", f"/evaluaciones/{ev_id}")
    if ev is None:
        return
    capacidades = api_ok("GET", "/capacidades")
    if capacidades is None:
        return
    org = api_ok("GET", f"/organizaciones/{ev['organizacion_id']}")
    if org is None:
        return

    st.title(f"Evaluación — {org['nombre']}")

    es_editable = ev["estado_label"] in ("Borrador", "En progreso")

    if es_editable:
        _render_formulario_evaluacion(ev, capacidades)
    else:
        _render_resultado_evaluacion(ev, org)


def _render_formulario_evaluacion(ev, capacidades):
    respuestas_por_cap = {r["capacidad_id"]: r for r in ev["respuestas"]}
    objetivos_por_cap = {o["capacidad_id"]: o for o in ev["objetivos"]}

    col_estado, col_prog = st.columns([2, 3])
    with col_estado:
        indicador = st.empty()
    with col_prog:
        st.progress(ev["progreso_pct"] / 100, text=f"{ev['progreso_pct']}% completado")

    st.info(
        "El nivel actual y el nivel objetivo deben ser establecidos por el consultor a partir del "
        "relevamiento y de las evidencias disponibles. Las descripciones de la escala funcionan como "
        "criterios orientativos y no reemplazan el análisis profesional."
    )
    with st.expander("Ver escala de niveles (1 a 5)"):
        for nivel, label in NIVEL_MADUREZ_LABELS.items():
            st.markdown(f"**{label}** — {NIVEL_MADUREZ_DESCRIPCIONES[nivel]}")

    respuestas_payload = []
    objetivos_payload = []
    algun_error = False

    for cap in capacidades:
        st.markdown(f"#### {cap['nombre']}")
        st.caption(cap["dominio"])
        col1, col2 = st.columns(2)
        actual_previo = respuestas_por_cap.get(cap["id"], {}).get("nivel_actual", 1)
        objetivo_previo = objetivos_por_cap.get(cap["id"], {}).get("nivel_objetivo", actual_previo)
        with col1:
            actual = st.select_slider(
                "Nivel actual",
                options=[1, 2, 3, 4, 5],
                value=actual_previo,
                format_func=lambda v: NIVEL_MADUREZ_LABELS[v],
                help=NIVEL_MADUREZ_DESCRIPCIONES[actual_previo],
                key=f"actual_{ev['id']}_{cap['id']}",
            )
        with col2:
            # value= usa solo el último nivel objetivo guardado (nunca el
            # valor recién devuelto por el slider "actual" de esta misma
            # corrida): computarlo a partir de otro widget de la misma
            # corrida hace que Streamlit descarte el valor que el usuario ya
            # había elegido acá. La regla "objetivo >= actual" se aplica
            # como validación explícita más abajo, no como valor por defecto.
            objetivo = st.select_slider(
                "Nivel objetivo",
                options=[1, 2, 3, 4, 5],
                value=objetivo_previo,
                format_func=lambda v: NIVEL_MADUREZ_LABELS[v],
                help=NIVEL_MADUREZ_DESCRIPCIONES[objetivo_previo],
                key=f"objetivo_{ev['id']}_{cap['id']}",
            )
        if objetivo < actual:
            st.error("El nivel objetivo no puede ser menor que el nivel actual.")
            algun_error = True

        with st.expander("Observación, evidencia y justificación (opcional)"):
            justif_actual = st.text_area(
                "Justificación del nivel actual", value=respuestas_por_cap.get(cap["id"], {}).get("justificacion") or "",
                key=f"just_actual_{ev['id']}_{cap['id']}",
            )
            evidencia = st.text_area(
                "Evidencia o referencia", value=respuestas_por_cap.get(cap["id"], {}).get("evidencia") or "",
                key=f"evidencia_{ev['id']}_{cap['id']}",
            )
            observacion = st.text_area(
                "Observación", value=respuestas_por_cap.get(cap["id"], {}).get("observacion") or "",
                key=f"obs_{ev['id']}_{cap['id']}",
            )
            justif_objetivo = st.text_area(
                "Justificación del nivel objetivo", value=objetivos_por_cap.get(cap["id"], {}).get("justificacion") or "",
                key=f"just_obj_{ev['id']}_{cap['id']}",
            )

        respuestas_payload.append(
            {"capacidad_id": cap["id"], "nivel_actual": actual, "justificacion": justif_actual or None, "evidencia": evidencia or None, "observacion": observacion or None}
        )
        objetivos_payload.append(
            {"capacidad_id": cap["id"], "nivel_objetivo": objetivo, "justificacion": justif_objetivo or None}
        )
        st.divider()

    # Guardado automático: solo si algo cambió respecto de lo ya persistido.
    clave_sync = f"ev_sync_{ev['id']}"
    firma_actual = str((respuestas_payload, objetivos_payload))
    if st.session_state.get(clave_sync) != firma_actual and not algun_error:
        resp = _guardar_parcial(ev["id"], respuestas_payload, objetivos_payload)
        if resp.status_code == 200:
            st.session_state[clave_sync] = firma_actual
            indicador.success("Guardado ✓ · " + datetime.now().strftime("%H:%M:%S"))
        elif resp.status_code == 422:
            indicador.warning("Cambios pendientes — revisá el error marcado arriba antes de guardar.")
        else:
            indicador.error("No se pudo guardar el avance.")
    else:
        indicador.success("Guardado ✓") if not algun_error else indicador.warning("Cambios pendientes")

    st.divider()
    if st.button("✅ Finalizar evaluación", type="primary", disabled=algun_error):
        resp = api("POST", f"/evaluaciones/{ev['id']}/calcular-pesos")
        if resp.status_code == 200:
            resp = api("POST", f"/evaluaciones/{ev['id']}/finalizar")
        if resp.status_code == 200:
            st.success("Evaluación finalizada. Se generaron diagnóstico, brechas, ranking, recomendación y roadmap.")
            st.rerun()
        elif resp.status_code == 422:
            detalle = resp.json()
            if detalle.get("error") == "evaluacion_incompleta":
                nombres = {c["id"]: c["nombre"] for c in capacidades}
                faltantes = [nombres.get(cid, cid) for cid in detalle["capacidades_incompletas"]]
                st.error("Faltan completar: " + ", ".join(faltantes))
            else:
                st.error(detalle.get("mensaje", "No se pudo finalizar la evaluación."))
        else:
            st.error("No se pudo finalizar la evaluación.")


def _render_resultado_evaluacion(ev, org):
    resultado = ev["resultado"]
    st.markdown(f"### Estado: {tag_estado(ev['estado_label'])}", unsafe_allow_html=True)

    if not resultado:
        st.warning("Esta evaluación no tiene un resultado consolidado todavía.")
        return

    st.markdown("### Resumen")
    st.info(resultado["explicacion_general"])

    st.markdown("### Brechas identificadas")
    brechas_activas = [b for b in resultado["brechas"] if b["requiere_atencion"]]
    st.dataframe(
        [
            {"Capacidad": b["capacidad_id"], "Estado actual": b["estado_actual"], "Estado objetivo": b["estado_objetivo"], "Brecha (Bj)": b["valor"]}
            for b in brechas_activas
        ],
        use_container_width=True,
    )

    st.markdown("### Ranking de alternativas")
    st.dataframe(
        [{"Marco": r["marco_nombre"], "Nivel de adecuación (NAm)": r["nivel_adecuacion"]} for r in resultado["ranking"]],
        use_container_width=True,
    )

    with st.expander("Ver detalle por factor de adecuación"):
        for r_marco in resultado["ranking"]:
            st.markdown(f"**{r_marco['marco_nombre']}** — NAm = {r_marco['nivel_adecuacion']}")
            for v in r_marco["valoraciones"]:
                st.markdown(f"- *{v['factor']}* ({v['generado_por']}): **{v['nivel']}** — {v['justificacion']}")

    st.markdown("### Recomendación")
    rec = resultado["recomendacion"]
    st.success(f"Tipo: {rec['tipo']} — Marcos: {', '.join(rec['marcos_recomendados'])}")
    st.write(rec["justificacion"])

    st.markdown("### Roadmap propuesto")
    st.dataframe(
        [
            {"Fase": a["fase"], "Prioridad": a["prioridad"], "Acción": a["titulo"], "Marco de referencia": a["marco_referencia"], "Descripción": a["descripcion"]}
            for a in resultado["roadmap"]["acciones"]
        ],
        use_container_width=True,
    )

    st.markdown("### Validación del resultado")
    if ev["estado"] == "pendiente_validacion":
        observaciones = st.text_area("Observaciones (opcional)")
        col_a, col_b, col_c = st.columns(3)
        if col_a.button("✅ Aprobar"):
            api("POST", f"/evaluaciones/{ev['id']}/validar", json={"decision": "aprobar", "observaciones": observaciones})
            st.rerun()
        if col_b.button("🔄 Observar / reprocesar"):
            api("POST", f"/evaluaciones/{ev['id']}/validar", json={"decision": "observar", "observaciones": observaciones})
            st.rerun()
        if col_c.button("❌ Rechazar"):
            api("POST", f"/evaluaciones/{ev['id']}/validar", json={"decision": "rechazar", "observaciones": observaciones})
            st.rerun()
    else:
        st.write(f"Ya validada: **{ev['estado_label']}**" + (f" — {ev['observaciones_validacion']}" if ev["observaciones_validacion"] else ""))

    if ev["estado"] == "aprobado":
        if st.button("📄 Generar informe"):
            informe = api_ok("GET", f"/evaluaciones/{ev['id']}/informe")
            if informe:
                st.json(informe)


def render():
    vista = st.session_state.get("ev_vista", "listado")
    if vista == "detalle":
        _render_detalle()
    else:
        _render_listado()
