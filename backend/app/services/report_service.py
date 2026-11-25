from __future__ import annotations

import csv
from datetime import date, datetime, timezone
from decimal import Decimal
from io import BytesIO, StringIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session, joinedload

from app.models.production import ProductionRun
from app.services import stock_service


def get_production_report(
    db: Session,
    product_id: str | None = None,
    status_filter: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[dict]:
    query = db.query(ProductionRun).options(
        joinedload(ProductionRun.product),
        joinedload(ProductionRun.bom),
    )
    if product_id:
        query = query.filter(ProductionRun.product_id == product_id)
    if status_filter:
        query = query.filter(ProductionRun.status == status_filter)
    if date_from:
        query = query.filter(ProductionRun.production_date >= date_from)
    if date_to:
        query = query.filter(ProductionRun.production_date <= date_to)

    runs = query.order_by(ProductionRun.production_date.desc(), ProductionRun.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "production_number": r.production_number,
            "date": str(r.production_date),
            "product_name": r.product.name if r.product else "",
            "bom_version": r.bom.version if r.bom else 1,
            "batch_count": float(r.batch_count),
            "expected_output": float(r.planned_output),
            "actual_output": float(r.actual_good_output),
            "yield_percentage": float(r.yield_percentage),
            "yield_variance_pct": float(r.yield_variance_pct),
            "yield_flagged": r.yield_flagged,
            "total_cost": float(r.total_production_cost),
            "cost_per_packet": float(r.cost_per_packet),
            "status": r.status,
        }
        for r in runs
    ]


def get_variance_report(
    db: Session,
    product_id: str | None = None,
    flagged_only: bool = False,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[dict]:
    query = db.query(ProductionRun).options(
        joinedload(ProductionRun.product),
        joinedload(ProductionRun.consumptions),
    ).filter(ProductionRun.status != "CANCELLED")

    if product_id:
        query = query.filter(ProductionRun.product_id == product_id)
    if date_from:
        query = query.filter(ProductionRun.production_date >= date_from)
    if date_to:
        query = query.filter(ProductionRun.production_date <= date_to)

    rows: list[dict] = []
    for r in query.order_by(ProductionRun.production_date.desc()).all():
        for c in r.consumptions:
            if flagged_only and not c.is_flagged:
                continue
            total_actual = Decimal(str(c.actual_quantity)) + Decimal(str(c.damaged_quantity))
            rows.append(
                {
                    "production_run_id": r.id,
                    "production_number": r.production_number,
                    "date": str(r.production_date),
                    "product_name": r.product.name if r.product else "",
                    "material_name": c.material_name,
                    "material_type": c.material_type,
                    "planned": float(c.planned_quantity),
                    "actual": float(total_actual),
                    "unit": c.unit,
                    "variance": float(c.variance_quantity),
                    "variance_pct": float(c.variance_percentage),
                    "status": "FLAGGED" if c.is_flagged else "NORMAL",
                }
            )
    return rows


def get_cost_report(
    db: Session,
    product_id: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[dict]:
    query = db.query(ProductionRun).options(
        joinedload(ProductionRun.product),
        joinedload(ProductionRun.cost_details),
    ).filter(ProductionRun.status == "POSTED")

    if product_id:
        query = query.filter(ProductionRun.product_id == product_id)
    if date_from:
        query = query.filter(ProductionRun.production_date >= date_from)
    if date_to:
        query = query.filter(ProductionRun.production_date <= date_to)

    return [
        {
            "production_run_id": r.id,
            "production_number": r.production_number,
            "date": str(r.production_date),
            "product_name": r.product.name if r.product else "",
            "valuation_method": r.valuation_method,
            "raw_material_cost": float(r.total_material_cost),
            "packaging_cost": float(r.total_packaging_cost),
            "labour_cost": float(r.cost_details.labour_cost) if r.cost_details else 0.0,
            "gas_power_cost": (
                float(Decimal(str(r.cost_details.gas_cost)) + Decimal(str(r.cost_details.power_cost)))
                if r.cost_details
                else 0.0
            ),
            "other_overhead": float(r.cost_details.other_overhead) if r.cost_details else 0.0,
            "total_cost": float(r.total_production_cost),
            "good_output": float(r.actual_good_output),
            "cost_per_packet": float(r.cost_per_packet),
        }
        for r in query.order_by(ProductionRun.production_date.desc()).all()
    ]


def export_csv(title: str, headers: list[str], rows: list[list], generated_by: str) -> bytes:
    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow([f"O2A — {title}"])
    writer.writerow([f"Generated At: {datetime.now(timezone.utc).isoformat()}", f"Generated By: {generated_by}"])
    writer.writerow([])
    writer.writerow(headers)
    for row in rows:
        writer.writerow(row)
    return buf.getvalue().encode("utf-8-sig")


def export_pdf(title: str, headers: list[str], rows: list[list], generated_by: str) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4))
    styles = getSampleStyleSheet()
    elements = [
        Paragraph(f"<b>O2A — {title}</b>", styles["Title"]),
        Paragraph(
            f"Generated: {datetime.now(timezone.utc).strftime('%d/%m/%Y %H:%M UTC')} | By: {generated_by}",
            styles["Normal"],
        ),
        Spacer(1, 10),
    ]
    data = [headers] + [[str(c) for c in r] for r in rows]
    tbl = Table(data, repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4F46E5")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(tbl)
    doc.build(elements)
    return buf.getvalue()
