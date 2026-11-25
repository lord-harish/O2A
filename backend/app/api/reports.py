from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.services import report_service, stock_service

router = APIRouter()

report_readers = RoleChecker(["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER", "AUDITOR"])


@router.get("/production")
async def production_report(
    product_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = report_service.get_production_report(
        db,
        product_id=product_id,
        status_filter=status_filter,
        date_from=date_from,
        date_to=date_to,
    )
    if export in {"csv", "excel", "pdf"}:
        headers = [
            "Production No.",
            "Date",
            "Product",
            "Batches",
            "Expected",
            "Actual Good",
            "Yield %",
            "Yield Var %",
            "Total Cost (Rs.)",
            "Cost/Packet (Rs.)",
            "Status",
        ]
        table_rows = [
            [
                r["production_number"],
                r["date"],
                r["product_name"],
                r["batch_count"],
                r["expected_output"],
                r["actual_output"],
                r["yield_percentage"],
                r["yield_variance_pct"],
                r["total_cost"],
                r["cost_per_packet"],
                r["status"],
            ]
            for r in rows
        ]
        if export == "pdf":
            content = report_service.export_pdf("Production Report", headers, table_rows, current_user.name)
            return Response(
                content=content,
                media_type="application/pdf",
                headers={"Content-Disposition": 'attachment; filename="production-report.pdf"'},
            )
        content = report_service.export_csv("Production Report", headers, table_rows, current_user.name)
        return Response(
            content=content,
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="production-report.csv"'},
        )
    return {"items": rows}


@router.get("/variance")
async def variance_report(
    product_id: str | None = Query(default=None),
    flagged_only: bool = Query(default=False),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = report_service.get_variance_report(
        db,
        product_id=product_id,
        flagged_only=flagged_only,
        date_from=date_from,
        date_to=date_to,
    )
    if export in {"csv", "excel", "pdf"}:
        headers = ["Production", "Date", "Product", "Material", "Planned", "Actual", "Unit", "Variance", "Variance %", "Status"]
        table_rows = [
            [
                r["production_number"],
                r["date"],
                r["product_name"],
                r["material_name"],
                r["planned"],
                r["actual"],
                r["unit"],
                r["variance"],
                r["variance_pct"],
                r["status"],
            ]
            for r in rows
        ]
        if export == "pdf":
            content = report_service.export_pdf("Production Variance Report", headers, table_rows, current_user.name)
            return Response(
                content=content,
                media_type="application/pdf",
                headers={"Content-Disposition": 'attachment; filename="variance-report.pdf"'},
            )
        content = report_service.export_csv("Production Variance Report", headers, table_rows, current_user.name)
        return Response(
            content=content,
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="variance-report.csv"'},
        )
    return {"items": rows}


@router.get("/cost")
async def cost_report(
    product_id: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = report_service.get_cost_report(db, product_id=product_id, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "pdf"}:
        headers = ["Production", "Date", "Product", "Raw Mat (Rs.)", "Packaging (Rs.)", "Labour (Rs.)", "Gas/Power (Rs.)", "Total (Rs.)", "Good Output", "Cost/Packet (Rs.)"]
        table_rows = [
            [
                r["production_number"],
                r["date"],
                r["product_name"],
                r["raw_material_cost"],
                r["packaging_cost"],
                r["labour_cost"],
                r["gas_power_cost"],
                r["total_cost"],
                r["good_output"],
                r["cost_per_packet"],
            ]
            for r in rows
        ]
        if export == "pdf":
            content = report_service.export_pdf("Production Cost Report", headers, table_rows, current_user.name)
            return Response(
                content=content,
                media_type="application/pdf",
                headers={"Content-Disposition": 'attachment; filename="cost-report.pdf"'},
            )
        content = report_service.export_csv("Production Cost Report", headers, table_rows, current_user.name)
        return Response(
            content=content,
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="cost-report.csv"'},
        )
    return {"items": rows}


@router.get("/stock")
async def stock_report_endpoint(
    item_type: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = stock_service.get_stock_report(db, item_type=item_type, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "pdf"}:
        headers = ["Type", "Code", "Item", "Unit", "Opening", "Receipts", "Prod Issues", "Wastage", "Sales", "Adjustments", "Closing"]
        table_rows = [
            [
                r.item_type,
                r.item_code,
                r.item_name,
                r.unit,
                r.opening,
                r.receipts,
                r.production_issues,
                r.wastage,
                r.sales,
                r.adjustments,
                r.closing,
            ]
            for r in rows
        ]
        if export == "pdf":
            content = report_service.export_pdf("Stock Report", headers, table_rows, current_user.name)
            return Response(
                content=content,
                media_type="application/pdf",
                headers={"Content-Disposition": 'attachment; filename="stock-report.pdf"'},
            )
        content = report_service.export_csv("Stock Report", headers, table_rows, current_user.name)
        return Response(
            content=content,
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="stock-report.csv"'},
        )
    return {"items": rows}
