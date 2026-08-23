"""
Tema visual (incremento: identidad visual azul).

Recolorea, en tonos azules, el sistema de diseño "Organic" exportado desde
Claude Design (proyecto "Herramienta de Marcos") — mismos radios, espaciado
y forma de tarjetas/botones/píldoras, con una paleta y tipografía propias
(Poppins + Figtree en vez de Caprasimo + Figtree, a pedido explícito, para
un tono más sobrio de herramienta de consultoría).

No se copian recursos gráficos de Claude Design: los íconos son los mismos
trazos Lucide (open source) que ya traía el mockup, recoloreados vía
`currentColor`.
"""
import streamlit as st

# ---------------------------------------------------------------------------
# Paleta (equivalente en azul a los tokens de styles.css del diseño)
# ---------------------------------------------------------------------------

COLOR_BG = "#F2F5FB"
COLOR_SURFACE = "#E4EAF6"
COLOR_TEXT = "#10192B"

COLOR_ACCENT = "#2F5FD6"          # acento primario (antes terracota)
COLOR_ACCENT_2 = "#2B8A99"        # acento secundario, segunda voz (antes salvia)

ACCENT = {
    100: "#EEF2FF", 200: "#DDE6FF", 300: "#B9CAFF", 400: "#8AA7F7",
    500: "#5C82E6", 600: "#3F66D0", 700: "#2C4EAC", 800: "#1F3A80", 900: "#142757",
}
ACCENT_2 = {
    100: "#E7F7F9", 200: "#CDEEF2", 300: "#A3DDE4", 400: "#6FC0CB",
    500: "#46A3B0", 600: "#2F8492", 700: "#246570", 800: "#1A4A52", 900: "#113136",
}
NEUTRAL = {
    100: "#F7F9FC", 200: "#EEF1F8", 300: "#DCE3F0", 400: "#C0CBE0",
    500: "#9AA8C7", 600: "#7885A8", 700: "#5C6786", 800: "#414962", 900: "#282D40",
}

FONT_HEADING = "'Poppins', system-ui, sans-serif"
FONT_BODY = "'Figtree', system-ui, sans-serif"

RADIUS_MD = "16px"
RADIUS_LG = "28px"

_THEME_CSS = f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&family=Poppins:wght@600;700&display=swap');

:root {{
  --color-bg: {COLOR_BG};
  --color-surface: {COLOR_SURFACE};
  --color-text: {COLOR_TEXT};
  --color-accent: {COLOR_ACCENT};
  --color-accent-2: {COLOR_ACCENT_2};
  --color-divider: color-mix(in srgb, {COLOR_TEXT} 16%, transparent);
  --font-heading: {FONT_HEADING};
  --font-body: {FONT_BODY};
  --radius-md: {RADIUS_MD};
  --radius-lg: {RADIUS_LG};
  --shadow-sm: 0 1px 2px color-mix(in srgb, {COLOR_TEXT} 14%, transparent);
  --shadow-md: 0 3px 10px color-mix(in srgb, {COLOR_TEXT} 16%, transparent);
}}

html, body, [class*="css"] {{ font-family: var(--font-body); }}
[data-testid="stAppViewContainer"] {{ background: var(--color-bg); }}
h1, h2, h3, h4, .stMarkdown h1, .stMarkdown h2, .stMarkdown h3, .stMarkdown h4 {{
  font-family: var(--font-heading) !important; font-weight: 600 !important;
  letter-spacing: -0.015em;
}}

/* — barra lateral: superficie clara con esquina derecha redondeada, como el mockup — */
[data-testid="stSidebar"] {{
  background: var(--color-surface);
  border-radius: 0 var(--radius-lg) var(--radius-lg) 0;
}}
[data-testid="stSidebar"] [data-testid="stMarkdownContainer"] p {{ margin-bottom: 0; }}

/* — botones: forma píldora, variantes por color de acento — */
.stButton > button, .stFormSubmitButton > button, .stDownloadButton > button {{
  border-radius: 999px !important;
  font-family: var(--font-heading) !important; font-weight: 600 !important;
  border-width: 1.5px !important;
  transition: transform .12s ease, box-shadow .12s ease;
}}
.stButton > button[kind="primary"], .stFormSubmitButton > button[kind="primary"] {{
  background: var(--color-accent) !important; border-color: var(--color-accent) !important;
}}
.stButton > button[kind="primary"]:hover, .stFormSubmitButton > button[kind="primary"]:hover {{
  background: {ACCENT[700]} !important; border-color: {ACCENT[700]} !important;
}}
.stButton > button[kind="secondary"]:hover {{
  border-color: var(--color-accent) !important; color: var(--color-accent) !important;
}}

/* — campos de texto, áreas y selects: bordes redondeados — */
.stTextInput input, .stTextArea textarea, .stNumberInput input,
.stSelectbox > div > div, .stMultiSelect > div > div {{
  border-radius: var(--radius-md) !important;
}}
.stTextInput input:focus, .stTextArea textarea:focus {{
  border-color: var(--color-accent) !important;
  box-shadow: 0 0 0 1px var(--color-accent) !important;
}}

/* — tarjetas con borde (st.container(border=True)) — */
[data-testid="stVerticalBlockBorderWrapper"] {{
  border-radius: var(--radius-lg) !important;
  box-shadow: var(--shadow-sm);
}}

/* — barra de progreso — */
.stProgress > div > div > div > div {{ background: var(--color-accent) !important; }}

/* — pestañas — */
.stTabs [data-baseweb="tab-list"] {{ gap: 4px; }}
.stTabs [data-baseweb="tab"] {{ border-radius: 999px 999px 0 0; }}
.stTabs [aria-selected="true"] {{ color: var(--color-accent) !important; }}
.stTabs [data-baseweb="tab-highlight"] {{ background-color: var(--color-accent) !important; }}

/* — expanders — */
[data-testid="stExpander"] {{ border-radius: var(--radius-md) !important; }}

/* — sliders (nivel actual/objetivo) — */
[data-testid="stSlider"] [role="slider"] {{ background: var(--color-accent) !important; }}
</style>
"""


def inyectar_tema():
    st.markdown(_THEME_CSS, unsafe_allow_html=True)


# ---------------------------------------------------------------------------
# Íconos (trazos Lucide, igual que el mockup — no son un recurso gráfico
# propietario, se recolorean vía currentColor / color CSS).
# ---------------------------------------------------------------------------

ICONOS = {
    "organizaciones": '<path d="M4 21V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v15"></path><path d="M15 10h3a2 2 0 0 1 2 2v9"></path><path d="M2 21h20"></path><path d="M8 8h3M8 12h3M8 16h3"></path>',
    "evaluaciones": '<path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"></path><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"></path><path d="M9 12h6M9 16h4"></path>',
    "marcos": '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>',
    "ajustes": '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6h.09A1.65 1.65 0 0 0 10.6 3.09V3a2 2 0 1 1 4 0v.09A1.65 1.65 0 0 0 16.11 4.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 20.4 9v.09c.36.14.66.4.85.72"></path>',
    "grid": '<rect x="3" y="3" width="7" height="7" rx="2"></rect><rect x="14" y="3" width="7" height="7" rx="2"></rect><rect x="3" y="14" width="7" height="7" rx="2"></rect><rect x="14" y="14" width="7" height="7" rx="2"></rect>',
    "buscar": '<circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4-4"></path>',
}


def icono_svg(nombre: str, tamano: int = 20, color: str = "currentColor") -> str:
    return (
        f'<svg width="{tamano}" height="{tamano}" viewBox="0 0 24 24" fill="none" '
        f'stroke="{color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'
        f"{ICONOS[nombre]}</svg>"
    )


# ---------------------------------------------------------------------------
# Tags / badges de estado (equivalentes a .tag / .tag-accent / .tag-accent-2)
# ---------------------------------------------------------------------------

_TAG_ESTILOS = {
    "accent": (ACCENT[100], ACCENT[800]),
    "accent-2": (ACCENT_2[100], ACCENT_2[800]),
    "neutral": (NEUTRAL[200], NEUTRAL[800]),
    "outline": (None, COLOR_ACCENT),
}

_ESTADO_A_ESTILO = {
    "Borrador": "neutral",
    "En progreso": "accent",
    "Finalizada": "accent-2",
}


def tag_html(texto: str, estilo: str = "neutral") -> str:
    bg, color = _TAG_ESTILOS.get(estilo, _TAG_ESTILOS["neutral"])
    if bg is None:  # outline
        css = f"border:1.5px solid {color}; color:{color}; background:transparent;"
    else:
        css = f"background:{bg}; color:{color};"
    return (
        f'<span style="display:inline-flex; align-items:center; font-size:12px; '
        f'font-weight:600; padding:4px 12px; border-radius:999px; {css}">{texto}</span>'
    )


def tag_estado(estado_label: str) -> str:
    return tag_html(estado_label, _ESTADO_A_ESTILO.get(estado_label, "neutral"))


def icon_circle_html(nombre_icono: str, bg: str, color: str, size: int = 54) -> str:
    return (
        f'<div style="width:{size}px; height:{size}px; border-radius:50%; background:{bg}; '
        f'display:grid; place-items:center; color:{color};">{icono_svg(nombre_icono, size * 0.44)}</div>'
    )
