"""
Interfaz de demostración (Streamlit), correspondiente a las vistas de
resultados descriptas en el apartado 5.11.1 (Tabla 45).

Reproduce la secuencia de interacción del apartado 5.5:

  Seleccionar/crear organización -> Registrar información y objetivos
  -> Procesamiento autónomo -> Revisar resultado consolidado
  -> Aprobar / observar / rechazar -> Generar informe.

Se comunica con la API (app/api/main.py) vía HTTP; no contiene lógica de
negocio propia. Ejecutar con: streamlit run ui/streamlit_app.py
(requiere que la API esté corriendo en API_URL, ver README).
"""
import os

import requests
import streamlit as st

API_URL = os.environ.get("API_URL", "http://localhost:8000")

st.set_page_config(page_title="Selección de marcos de gestión de datos", layout="wide")

NIVEL_MADUREZ_LABELS = {
    1: "1 - Inexistente o informal",
    2: "2 - Parcialmente implementada",
    3: "3 - Definida y aplicada",
    4: "4 - Gestionada y medida",
    5: "5 - Optimizada y mejorada continuamente",
}


@st.cache_data(ttl=60)
def obtener_capacidades():
    return requests.get(f"{API_URL}/capacidades").json()


@st.cache_data(ttl=60)
def obtener_marcos():
    return requests.get(f"{API_URL}/marcos").json()


def obtener_organizaciones():
    return requests.get(f"{API_URL}/organizaciones").json()


st.title("Sistema de apoyo a la selección de marcos de gestión de datos")
st.caption(
    "Prototipo del Capítulo VI. El diagnóstico, las brechas, el ranking, la "
    "recomendación y el roadmap se generan de forma autónoma; el consultor "
    "interviene únicamente al inicio (contexto y objetivos) y al final "
    "(validación del resultado consolidado)."
)

try:
    requests.get(f"{API_URL}/health", timeout=3).raise_for_status()
except requests.exceptions.RequestException:
    st.error(
        f"No se pudo conectar con la API en {API_URL}. "
        "Iniciala con: uvicorn app.api.main:app --reload (ver README)."
    )
    st.stop()

tab_nueva, tab_resultado = st.tabs(["Nueva evaluación", "Consultar evaluación"])

# ---------------------------------------------------------------------------
# Tab 1: registrar organización + relevamiento + objetivos -> procesar
# ---------------------------------------------------------------------------
with tab_nueva:
    st.header("1. Organización")

    organizaciones = obtener_organizaciones()
    opciones = {"— Registrar nueva —": None}
    opciones.update({f"{o['nombre']} ({o['sector']})": o for o in organizaciones})
    seleccion = st.selectbox("Organización", list(opciones.keys()))
    org = opciones[seleccion]

    if org is None:
        col1, col2 = st.columns(2)
        with col1:
            nombre = st.text_input("Nombre de la organización")
            sector = st.text_input("Sector de actividad", value="tecnología")
            tamano = st.selectbox("Tamaño", ["pequeña", "mediana", "grande"], index=1)
        with col2:
            nivel_regulacion = st.selectbox("Nivel de regulación", ["bajo", "medio", "alto"], index=1)
            entorno_tecnologico = st.selectbox(
                "Entorno tecnológico", ["basico", "intermedio", "avanzado"], index=1
            )
            prioridades = st.text_input(
                "Prioridades estratégicas (separadas por coma)",
                value="calidad de datos, cumplimiento normativo",
            )

        if st.button("Registrar organización"):
            payload = {
                "nombre": nombre,
                "sector": sector,
                "tamano": tamano,
                "nivel_regulacion": nivel_regulacion,
                "entorno_tecnologico": entorno_tecnologico,
                "prioridades_estrategicas": [p.strip() for p in prioridades.split(",") if p.strip()],
            }
            r = requests.post(f"{API_URL}/organizaciones", json=payload)
            if r.status_code == 201:
                st.success(f"Organización '{nombre}' registrada. Seleccionala en el desplegable para continuar.")
                st.cache_data.clear()
                st.rerun()
            else:
                st.error(r.json())
    else:
        st.json(org)

        st.header("2. Relevamiento: estado actual y estado objetivo")
        st.caption(
            "Para cada capacidad, indicá el nivel de desarrollo actual (relevamiento) "
            "y el nivel objetivo (mejora que la organización quiere alcanzar). "
            "Bj = Estado objetivo − Estado actual."
        )
        with st.expander("Ver escala de niveles de madurez (Tabla 21)"):
            st.table(
                [{"Nivel": k, "Descripción": v.split(" - ", 1)[1]} for k, v in NIVEL_MADUREZ_LABELS.items()]
            )

        capacidades = obtener_capacidades()
        respuestas = []
        objetivos = []

        for cap in capacidades:
            col1, col2, col3 = st.columns([2, 1.5, 1.5])
            with col1:
                st.markdown(f"**{cap['nombre']}**  \n_{cap['dominio']}_")
            with col2:
                actual = st.select_slider(
                    "Estado actual",
                    options=[1, 2, 3, 4, 5],
                    value=2,
                    format_func=lambda v: NIVEL_MADUREZ_LABELS[v],
                    help="Nivel de desarrollo real de la organización hoy en esta capacidad (Tabla 18).",
                    key=f"actual_{cap['id']}",
                )
            with col3:
                objetivo = st.select_slider(
                    "Estado objetivo",
                    options=[1, 2, 3, 4, 5],
                    value=4,
                    format_func=lambda v: NIVEL_MADUREZ_LABELS[v],
                    help="Nivel de desarrollo que la organización aspira a alcanzar en esta capacidad (Tabla 19).",
                    key=f"objetivo_{cap['id']}",
                )
            respuestas.append({"capacidad_id": cap["id"], "nivel_actual": actual})
            objetivos.append({"capacidad_id": cap["id"], "nivel_objetivo": objetivo})

        st.divider()
        if st.button("Ejecutar evaluación autónoma", type="primary"):
            payload = {"organizacion_id": org["id"], "respuestas": respuestas, "objetivos": objetivos}
            with st.spinner("Procesando de forma autónoma: brechas, ranking, recomendación y roadmap…"):
                r = requests.post(f"{API_URL}/evaluaciones", json=payload)
            if r.status_code == 201:
                st.session_state["ultima_evaluacion_id"] = r.json()["id"]
                st.success(f"Evaluación {r.json()['id']} generada. Andá a la pestaña 'Consultar evaluación'.")
            else:
                st.error(r.json())

# ---------------------------------------------------------------------------
# Tab 2: consultar resultado consolidado + validar + informe
# ---------------------------------------------------------------------------
with tab_resultado:
    ev_id_default = st.session_state.get("ultima_evaluacion_id", "")
    ev_id = st.text_input("ID de evaluación", value=ev_id_default)

    if ev_id:
        r = requests.get(f"{API_URL}/evaluaciones/{ev_id}")
        if r.status_code != 200:
            st.warning("Evaluación no encontrada.")
        else:
            ev = r.json()
            st.subheader(f"Estado: {ev['estado']}")

            if ev["resultado"]:
                resultado = ev["resultado"]

                st.markdown("### Resumen")
                st.info(resultado["explicacion_general"])

                st.markdown("### Brechas identificadas")
                brechas_activas = [b for b in resultado["brechas"] if b["requiere_atencion"]]
                st.dataframe(
                    [
                        {
                            "Capacidad": b["capacidad_id"],
                            "Estado actual": b["estado_actual"],
                            "Estado objetivo": b["estado_objetivo"],
                            "Brecha (Bj)": b["valor"],
                        }
                        for b in brechas_activas
                    ],
                    use_container_width=True,
                )

                st.markdown("### Ranking de alternativas")
                st.dataframe(
                    [
                        {
                            "Marco": r["marco_nombre"],
                            "Nivel de adecuación (NAm)": r["nivel_adecuacion"],
                        }
                        for r in resultado["ranking"]
                    ],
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
                        {
                            "Fase": a["fase"],
                            "Prioridad": a["prioridad"],
                            "Acción": a["titulo"],
                            "Marco de referencia": a["marco_referencia"],
                            "Descripción": a["descripcion"],
                        }
                        for a in resultado["roadmap"]["acciones"]
                    ],
                    use_container_width=True,
                )

                st.markdown("### Validación del resultado")
                if ev["estado"] == "pendiente_validacion":
                    observaciones = st.text_area("Observaciones (opcional)")
                    col_a, col_b, col_c = st.columns(3)
                    if col_a.button("✅ Aprobar"):
                        requests.post(f"{API_URL}/evaluaciones/{ev_id}/validar", json={"decision": "aprobar", "observaciones": observaciones})
                        st.rerun()
                    if col_b.button("🔄 Observar / reprocesar"):
                        requests.post(f"{API_URL}/evaluaciones/{ev_id}/validar", json={"decision": "observar", "observaciones": observaciones})
                        st.rerun()
                    if col_c.button("❌ Rechazar"):
                        requests.post(f"{API_URL}/evaluaciones/{ev_id}/validar", json={"decision": "rechazar", "observaciones": observaciones})
                        st.rerun()
                else:
                    st.write(f"Ya validada: **{ev['estado']}**" + (f" — {ev['observaciones_validacion']}" if ev['observaciones_validacion'] else ""))

                if ev["estado"] == "aprobado":
                    if st.button("Generar informe"):
                        r_informe = requests.get(f"{API_URL}/evaluaciones/{ev_id}/informe")
                        st.json(r_informe.json())
