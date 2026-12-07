"""
Exportación a PDF del resultado consolidado de una evaluación ya validada
(decisión "aprobar", RF-15 / 5.3.1). Solo redacta en PDF información que ya
fue calculada por el motor de recomendación y el componente de IA; no agrega
ni recalcula ningún valor.

La identidad visual (colores, tipografía, logo) replica la de la interfaz
web (ver web/styles.css y la función logoMarcos de web/app.js), para que el
informe descargado no se vea como un documento genérico ajeno al sistema.
"""
from __future__ import annotations

from io import BytesIO
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.engine import FACTOR_LABELS
from app.core.models import Evaluacion, Organizacion
from app.core.weighting import pesos_a_porcentajes_enteros
from app.data.capacidades import CAPACIDADES

_NOMBRE_CAPACIDAD = {c.id: c.nombre for c in CAPACIDADES}

# --- Identidad visual: misma paleta que :root en web/styles.css -------------
_TEXT = colors.HexColor("#10192B")
_TEXT_MUTED = colors.HexColor("#5C6786")
_ACCENT = colors.HexColor("#2F5FD6")
_ACCENT_700 = colors.HexColor("#2C4EAC")
_ACCENT_800 = colors.HexColor("#1F3A80")
_ACCENT_100 = colors.HexColor("#EEF2FF")
_TEAL = colors.HexColor("#2B8A99")
_TEAL_800 = colors.HexColor("#1A4A52")
_TEAL_100 = colors.HexColor("#E7F7F9")
_NEUTRAL_200 = colors.HexColor("#EEF1F8")
_DIVIDER = colors.HexColor("#D7DEEA")
_WHITE = colors.white

_DIR_FUENTES = Path(__file__).resolve().parent.parent / "assets" / "fonts"
_FUENTES = {
    "Poppins-Regular": "Poppins-Regular.ttf",
    "Poppins-Medium": "Poppins-Medium.ttf",
    "Poppins-SemiBold": "Poppins-SemiBold.ttf",
    "Poppins-Bold": "Poppins-Bold.ttf",
    "Figtree-Regular": "Figtree-Regular.ttf",
    "Figtree-Medium": "Figtree-Medium.ttf",
    "Figtree-SemiBold": "Figtree-SemiBold.ttf",
}
for _nombre, _archivo in _FUENTES.items():
    pdfmetrics.registerFont(TTFont(_nombre, str(_DIR_FUENTES / _archivo)))


def _estilos():
    hoja = getSampleStyleSheet()
    hoja.add(ParagraphStyle(name="TituloReporte", fontName="Poppins-Bold", fontSize=20, leading=24, textColor=_ACCENT_800, spaceAfter=4))
    hoja.add(ParagraphStyle(name="Subtitulo", fontName="Figtree-Regular", fontSize=10.5, textColor=_TEXT_MUTED, spaceAfter=18))
    hoja.add(ParagraphStyle(name="H2Reporte", fontName="Poppins-SemiBold", fontSize=13.5, textColor=_ACCENT_800, spaceBefore=20, spaceAfter=8))
    hoja.add(ParagraphStyle(name="CuerpoReporte", fontName="Figtree-Regular", fontSize=10, leading=15, textColor=_TEXT, spaceAfter=8))
    hoja.add(ParagraphStyle(name="HeroEtiqueta", fontName="Figtree-SemiBold", fontSize=8.5, textColor=colors.HexColor("#CFEFF3"), spaceAfter=6))
    hoja.add(ParagraphStyle(name="HeroTitulo", fontName="Poppins-Bold", fontSize=18, leading=22, textColor=_WHITE, spaceAfter=10))
    hoja.add(ParagraphStyle(name="HeroCuerpo", fontName="Figtree-Regular", fontSize=10, leading=14.5, textColor=colors.HexColor("#E3F3F5")))
    hoja.add(ParagraphStyle(name="AccionTitulo", fontName="Figtree-SemiBold", fontSize=10.5, textColor=_TEXT))
    hoja.add(ParagraphStyle(name="AccionCuerpo", fontName="Figtree-Regular", fontSize=9.5, leading=13.5, textColor=_TEXT_MUTED, spaceAfter=12))
    hoja.add(ParagraphStyle(name="BadgeTexto", fontName="Figtree-SemiBold", fontSize=8.5, textColor=_TEAL_800))
    hoja.add(ParagraphStyle(name="CeldaCabecera", fontName="Figtree-SemiBold", fontSize=9, textColor=_WHITE))
    hoja.add(ParagraphStyle(name="CeldaTexto", fontName="Figtree-Regular", fontSize=9.5, leading=13, textColor=_TEXT))
    return hoja


def _dibujar_logo(c, x: float, y: float, s: float) -> None:
    """Dibuja el logo (dos marcos superpuestos + check) con (x, y) como
    esquina inferior izquierda y "s" como lado del cuadrado, replicando el
    ícono SVG de logoMarcos() en web/app.js (viewBox 0 0 32 32)."""

    def cx(svg_x: float) -> float:
        return x + (svg_x / 32) * s

    def cy(svg_y: float) -> float:
        return y + ((32 - svg_y) / 32) * s

    c.saveState()
    c.setFillColor(_ACCENT)
    c.roundRect(x, y, s, s, s * 9 / 32, stroke=0, fill=1)

    c.setStrokeColor(_WHITE)
    c.setLineWidth(max(s * 2 / 32, 0.6))
    c.setLineJoin(1)
    c.setLineCap(1)

    c.setStrokeAlpha(0.55)
    c.roundRect(cx(6.5), cy(20.5), (14 / 32) * s, (14 / 32) * s, (3.5 / 32) * s, stroke=1, fill=0)

    c.setStrokeAlpha(1)
    c.roundRect(cx(11.5), cy(25.5), (14 / 32) * s, (14 / 32) * s, (3.5 / 32) * s, stroke=1, fill=0)

    p = c.beginPath()
    p.moveTo(cx(15), cy(18.7))
    p.lineTo(cx(17.1), cy(20.8))
    p.lineTo(cx(21.3), cy(16.2))
    c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


def _marco_pagina(c, doc) -> None:
    """Encabezado y pie de página, iguales en todas las páginas: misma
    banda de color y logo que la barra lateral de la interfaz."""
    ancho, alto = A4
    margen_x = 2 * cm
    c.saveState()

    alto_banda = 1.7 * cm
    c.setFillColor(_TEAL_800)
    c.rect(0, alto - alto_banda, ancho, alto_banda, stroke=0, fill=1)

    tam_logo = 1.0 * cm
    y_logo = alto - alto_banda + (alto_banda - tam_logo) / 2
    _dibujar_logo(c, margen_x, y_logo, tam_logo)

    c.setFillColor(_WHITE)
    c.setFont("Poppins-SemiBold", 14)
    c.drawString(margen_x + tam_logo + 0.35 * cm, alto - alto_banda + alto_banda / 2 - 5, "GDP")

    c.setStrokeColor(_DIVIDER)
    c.setLineWidth(0.6)
    c.line(margen_x, 1.5 * cm, ancho - margen_x, 1.5 * cm)
    c.setFillColor(_TEXT_MUTED)
    c.setFont("Figtree-Regular", 8)
    c.drawString(margen_x, 1.1 * cm, "Generado automáticamente por GDP — no reemplaza el informe en la aplicación")
    c.drawRightString(ancho - margen_x, 1.1 * cm, f"Página {doc.page}")
    c.restoreState()


def _tabla(encabezados: list[str], filas: list[list], anchos: list[float]) -> Table:
    hoja = getSampleStyleSheet()
    data = [[Paragraph(h, ParagraphStyle(name="h", fontName="Figtree-SemiBold", fontSize=9, textColor=_WHITE)) for h in encabezados]] + filas
    t = Table(data, colWidths=anchos, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), _ACCENT),
                ("ROUNDEDCORNERS", [8, 8, 8, 8]),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [_WHITE, _NEUTRAL_200]),
                ("LINEBELOW", (0, 0), (-1, -2), 0.5, _DIVIDER),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    return t


def _celda(texto: str, hoja, estilo: str = "CeldaTexto") -> Paragraph:
    return Paragraph(texto, hoja[estilo])


def _barra_progreso(pct: int, hoja) -> Table:
    ancho_total = 3.2 * cm
    ancho_lleno = max((ancho_total * pct / 100), 0.01 * cm)
    ancho_vacio = max(ancho_total - ancho_lleno, 0.01 * cm)
    barra = Table([["", ""]], colWidths=[ancho_lleno, ancho_vacio], rowHeights=[0.22 * cm])
    barra.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), _ACCENT),
                ("BACKGROUND", (1, 0), (1, 0), _NEUTRAL_200),
                ("ROUNDEDCORNERS", [999, 999, 999, 999]),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    fila = Table([[barra, Paragraph(f"{pct} %", hoja["CeldaTexto"])]], colWidths=[3.4 * cm, 1.4 * cm])
    fila.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 4)]))
    return fila


def _badge(texto: str, hoja) -> Table:
    badge = Table([[Paragraph(texto, hoja["BadgeTexto"])]])
    badge.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), _TEAL_100),
                ("ROUNDEDCORNERS", [9, 9, 9, 9]),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    return badge


def generar_pdf_evaluacion(evaluacion: Evaluacion, organizacion: Organizacion) -> bytes:
    if evaluacion.resultado is None:
        raise ValueError("La evaluación todavía no tiene un resultado consolidado.")

    r = evaluacion.resultado
    hoja = _estilos()
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        topMargin=2.9 * cm,
        bottomMargin=2.2 * cm,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        title=f"Evaluación {evaluacion.numero} — {organizacion.nombre}",
    )
    cuerpo: list = []

    cuerpo.append(Paragraph("Resultado consolidado de adecuación de marcos", hoja["TituloReporte"]))
    fecha = evaluacion.procesado_en.strftime("%d/%m/%Y") if evaluacion.procesado_en else "—"
    cuerpo.append(
        Paragraph(
            f"{organizacion.nombre} · Evaluación {evaluacion.numero} · procesada el {fecha}",
            hoja["Subtitulo"],
        )
    )

    rec = r.recomendacion
    nombres_rec = [x.marco_nombre for x in r.ranking if x.marco_id in rec.marcos_recomendados]
    etiqueta_rec = "RECOMENDACIÓN COMBINADA" if rec.tipo == "combinada" else "RECOMENDACIÓN INDIVIDUAL"
    hero_celda = [
        Paragraph(etiqueta_rec, hoja["HeroEtiqueta"]),
        Paragraph(" + ".join(nombres_rec) or "—", hoja["HeroTitulo"]),
        Paragraph(rec.justificacion, hoja["HeroCuerpo"]),
    ]
    hero = Table([[hero_celda]], colWidths=[17 * cm])
    hero.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), _TEAL_800),
                ("ROUNDEDCORNERS", [16, 16, 16, 16]),
                ("TOPPADDING", (0, 0), (-1, -1), 20),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 20),
                ("LEFTPADDING", (0, 0), (-1, -1), 22),
                ("RIGHTPADDING", (0, 0), (-1, -1), 22),
            ]
        )
    )
    cuerpo.append(hero)

    if r.explicacion_general:
        cuerpo.append(Paragraph("Resumen ejecutivo", hoja["H2Reporte"]))
        cuerpo.append(Paragraph(r.explicacion_general, hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Ranking de alternativas evaluadas", hoja["H2Reporte"]))
    filas_ranking = [
        [_celda(x.marco_nombre, hoja), _celda(f"{x.nivel_adecuacion:.2f}", hoja)] for x in r.ranking
    ]
    cuerpo.append(_tabla(["Marco", "Nivel de adecuación (NA)"], filas_ranking, [12 * cm, 5 * cm]))

    cuerpo.append(Paragraph("Ponderación de factores de adecuación", hoja["H2Reporte"]))
    pesos_pct = pesos_a_porcentajes_enteros({f: (d.get("peso") or 0) for f, d in (r.detalle_pesos or {}).items()})
    filas_pesos = []
    for factor, detalle in (r.detalle_pesos or {}).items():
        filas_pesos.append(
            [
                _celda(FACTOR_LABELS.get(factor, factor), hoja),
                _celda(f"Nivel {detalle.get('nivel_final', '—')}", hoja),
                _barra_progreso(pesos_pct[factor], hoja),
            ]
        )
    cuerpo.append(_tabla(["Factor", "Nivel", "Peso"], filas_pesos, [7 * cm, 4 * cm, 6 * cm]))
    if r.explicacion_pesos:
        cuerpo.append(Spacer(1, 10))
        cuerpo.append(Paragraph(r.explicacion_pesos, hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Brechas por capacidad", hoja["H2Reporte"]))
    brechas_con_atencion = [b for b in r.brechas if b.requiere_atencion]
    filas_brechas = [
        [
            _celda(_NOMBRE_CAPACIDAD.get(b.capacidad_id, b.capacidad_id), hoja),
            _celda(str(b.estado_actual), hoja),
            _celda(str(b.estado_objetivo), hoja),
            _celda(str(b.valor), hoja),
        ]
        for b in sorted(brechas_con_atencion, key=lambda b: b.valor, reverse=True)
    ]
    if filas_brechas:
        cuerpo.append(
            _tabla(["Capacidad", "Nivel actual", "Nivel objetivo", "Brecha"], filas_brechas, [8 * cm, 2.8 * cm, 3 * cm, 3.2 * cm])
        )
    else:
        cuerpo.append(Paragraph("No se registraron brechas activas.", hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Hoja de ruta propuesta", hoja["H2Reporte"]))
    for accion in sorted(r.roadmap.acciones, key=lambda a: (a.fase, a.prioridad)):
        fila_titulo = Table(
            [[Paragraph(f"Fase {accion.fase} — {accion.titulo}", hoja["AccionTitulo"]), _badge(accion.marco_referencia, hoja)]],
            colWidths=[13.5 * cm, 3.5 * cm],
        )
        fila_titulo.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("ALIGN", (1, 0), (1, 0), "RIGHT"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 0),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        cuerpo.append(fila_titulo)
        cuerpo.append(Paragraph(accion.descripcion, hoja["AccionCuerpo"]))

    cuerpo.append(Paragraph("Validación del consultor", hoja["H2Reporte"]))
    fecha_val = evaluacion.validado_en.strftime("%d/%m/%Y") if evaluacion.validado_en else "—"
    cuerpo.append(Paragraph(f"Resultado aprobado el {fecha_val}.", hoja["CuerpoReporte"]))
    if evaluacion.observaciones_validacion:
        cuerpo.append(Paragraph(f"Observaciones: {evaluacion.observaciones_validacion}", hoja["CuerpoReporte"]))

    doc.build(cuerpo, onFirstPage=_marco_pagina, onLaterPages=_marco_pagina)
    return buffer.getvalue()
