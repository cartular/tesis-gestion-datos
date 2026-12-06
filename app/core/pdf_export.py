"""
Exportación a PDF del resultado consolidado de una evaluación ya validada
(decisión "aprobar", RF-15 / 5.3.1). Solo redacta en PDF información que ya
fue calculada por el motor de recomendación y el componente de IA; no agrega
ni recalcula ningún valor.
"""
from __future__ import annotations

from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.engine import FACTOR_LABELS
from app.core.models import Evaluacion, Organizacion
from app.core.weighting import pesos_a_porcentajes_enteros
from app.data.capacidades import CAPACIDADES

_NOMBRE_CAPACIDAD = {c.id: c.nombre for c in CAPACIDADES}

_AZUL = colors.HexColor("#1D3A8F")
_GRIS = colors.HexColor("#F2F5FB")


def _estilos():
    hoja = getSampleStyleSheet()
    hoja.add(ParagraphStyle(name="TituloReporte", parent=hoja["Title"], textColor=_AZUL, spaceAfter=4))
    hoja.add(ParagraphStyle(name="Subtitulo", parent=hoja["Normal"], textColor=colors.grey, spaceAfter=16))
    hoja.add(ParagraphStyle(name="H2Reporte", parent=hoja["Heading2"], textColor=_AZUL, spaceBefore=18, spaceAfter=8))
    hoja.add(ParagraphStyle(name="CuerpoReporte", parent=hoja["BodyText"], spaceAfter=8, leading=15))
    return hoja


def _tabla(encabezados: list[str], filas: list[list[str]], anchos: list[float]) -> Table:
    data = [encabezados] + filas
    t = Table(data, colWidths=anchos, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), _AZUL),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, _GRIS]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D5DCEA")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    return t


def generar_pdf_evaluacion(evaluacion: Evaluacion, organizacion: Organizacion) -> bytes:
    if evaluacion.resultado is None:
        raise ValueError("La evaluación todavía no tiene un resultado consolidado.")

    r = evaluacion.resultado
    hoja = _estilos()
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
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
    cuerpo.append(Paragraph("Recomendación", hoja["H2Reporte"]))
    nombres_rec = [x.marco_nombre for x in r.ranking if x.marco_id in rec.marcos_recomendados]
    cuerpo.append(Paragraph(" + ".join(nombres_rec) or "—", hoja["CuerpoReporte"]))
    cuerpo.append(Paragraph(rec.justificacion, hoja["CuerpoReporte"]))

    if r.explicacion_general:
        cuerpo.append(Paragraph("Resumen ejecutivo", hoja["H2Reporte"]))
        cuerpo.append(Paragraph(r.explicacion_general, hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Ranking de alternativas evaluadas", hoja["H2Reporte"]))
    filas_ranking = [[x.marco_nombre, f"{x.nivel_adecuacion:.2f}"] for x in r.ranking]
    cuerpo.append(_tabla(["Marco", "Nivel de adecuación (NA)"], filas_ranking, [10 * cm, 6 * cm]))

    cuerpo.append(Paragraph("Ponderación de factores de adecuación", hoja["H2Reporte"]))
    pesos_pct = pesos_a_porcentajes_enteros({f: (d.get("peso") or 0) for f, d in (r.detalle_pesos or {}).items()})
    filas_pesos = []
    for factor, detalle in (r.detalle_pesos or {}).items():
        filas_pesos.append(
            [
                FACTOR_LABELS.get(factor, factor),
                f"Nivel {detalle.get('nivel_final', '—')}",
                f"{pesos_pct[factor]} %",
            ]
        )
    cuerpo.append(_tabla(["Factor", "Nivel", "Peso"], filas_pesos, [8 * cm, 4 * cm, 4 * cm]))
    if r.explicacion_pesos:
        cuerpo.append(Spacer(1, 8))
        cuerpo.append(Paragraph(r.explicacion_pesos, hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Brechas por capacidad", hoja["H2Reporte"]))
    brechas_con_atencion = [b for b in r.brechas if b.requiere_atencion]
    filas_brechas = [
        [_NOMBRE_CAPACIDAD.get(b.capacidad_id, b.capacidad_id), str(b.estado_actual), str(b.estado_objetivo), str(b.valor)]
        for b in sorted(brechas_con_atencion, key=lambda b: b.valor, reverse=True)
    ]
    if filas_brechas:
        cuerpo.append(_tabla(["Capacidad", "Nivel actual", "Nivel objetivo", "Brecha"], filas_brechas, [8 * cm, 2.6 * cm, 2.8 * cm, 2.6 * cm]))
    else:
        cuerpo.append(Paragraph("No se registraron brechas activas.", hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Hoja de ruta propuesta", hoja["H2Reporte"]))
    for accion in sorted(r.roadmap.acciones, key=lambda a: (a.fase, a.prioridad)):
        cuerpo.append(
            Paragraph(f"<b>Fase {accion.fase} — {accion.titulo}</b> ({accion.marco_referencia})", hoja["CuerpoReporte"])
        )
        cuerpo.append(Paragraph(accion.descripcion, hoja["CuerpoReporte"]))

    cuerpo.append(Paragraph("Validación del consultor", hoja["H2Reporte"]))
    fecha_val = evaluacion.validado_en.strftime("%d/%m/%Y") if evaluacion.validado_en else "—"
    cuerpo.append(Paragraph(f"Resultado aprobado el {fecha_val}.", hoja["CuerpoReporte"]))
    if evaluacion.observaciones_validacion:
        cuerpo.append(Paragraph(f"Observaciones: {evaluacion.observaciones_validacion}", hoja["CuerpoReporte"]))

    doc.build(cuerpo)
    return buffer.getvalue()
