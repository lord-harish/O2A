from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.services import (
    company_service,
    receivable_service,
    reconciliation_service,
    report_service,
    stock_service,
)

router = APIRouter()

report_readers = RoleChecker(["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER", "AUDITOR"])
finance_report_readers = RoleChecker(["ADMIN", "ACCOUNTANT", "OWNER", "AUDITOR"])


def _export_response(
    db: Session,
    report_key: str,
    title: str,
    filename_base: str,
    headers: list[str],
    table_rows: list[list],
    export_fmt: str,
    current_user: User,
    date_from: date | None = None,
    date_to: date | None = None,
    currency_cols: set[int] | None = None,
    summary_pairs: list[tuple[str, str | float | int]] | None = None,
) -> Response:
    company = company_service.get_or_create_company_settings(db)
    period = f"{date_from or 'Start'} to {date_to or 'Present'}"
    fmt = export_fmt.lower()
    report_service.record_report_snapshot(
        db=db,
        report_type=f"{report_key}_{fmt.upper()}",
        user_id=current_user.id,
        period=period,
    )

    if fmt == "pdf":
        content = report_service.export_pdf(
            title=title,
            headers=headers,
            rows=table_rows,
            generated_by=current_user.name,
            company_name=company.company_name,
            period_label=period,
        )
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename_base}.pdf"'},
        )
    if fmt in {"excel", "xlsx"}:
        content = report_service.export_excel(
            title=title,
            headers=headers,
            rows=table_rows,
            generated_by=current_user.name,
            company_name=company.company_name,
            period_label=period,
            currency_cols=currency_cols,
            summary_pairs=summary_pairs,
        )
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{filename_base}.xlsx"'},
        )
    content = report_service.export_csv(
        title=title,
        headers=headers,
        rows=table_rows,
        generated_by=current_user.name,
        company_name=company.company_name,
        period_label=period,
    )
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename_base}.csv"'},
    )


# ---------------------------------------------------------------------------
# Production, Variance, Cost & Stock (Phase 3 + Phase 4 Aliases)
# ---------------------------------------------------------------------------


@router.get("/production")
async def production_report(
    product_id: str | None = Query(default=None),
    bom_id: str | None = Query(default=None),
    created_by: str | None = Query(default=None),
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
        bom_id=bom_id,
        created_by=created_by,
        status_filter=status_filter,
        date_from=date_from,
        date_to=date_to,
    )
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Production No.", "Date", "Product", "BOM v", "Batches", "Expected", "Actual Good", "Yield %", "Yield Var %", "Total Cost (Rs.)", "Cost/Packet (Rs.)", "Status"]
        table_rows = [
            [r["production_number"], r["date"], r["product_name"], r["bom_version"], r["batch_count"], r["expected_output"], r["actual_output"], r["yield_percentage"], r["yield_variance_pct"], r["total_cost"], r["cost_per_packet"], r["status"]]
            for r in rows
        ]
        return _export_response(db, "PRODUCTION", "Production Report", "production-report", headers, table_rows, export, current_user, date_from, date_to, currency_cols={9, 10})
    return {"items": rows}


@router.get("/variance")
@router.get("/production/variance")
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
        db, product_id=product_id, flagged_only=flagged_only, date_from=date_from, date_to=date_to
    )
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Production", "Date", "Product", "Material", "Planned", "Actual", "Unit", "Variance", "Variance %", "Tolerance %", "Status"]
        table_rows = [
            [r["production_number"], r["date"], r["product_name"], r["material_name"], r["planned"], r["actual"], r["unit"], r["variance"], r["variance_pct"], r["tolerance"], r["status"]]
            for r in rows
        ]
        return _export_response(db, "VARIANCE", "Production Variance Report", "variance-report", headers, table_rows, export, current_user, date_from, date_to)
    return {"items": rows}


@router.get("/cost")
@router.get("/production/cost")
async def cost_report(
    product_id: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = report_service.get_cost_report(db, product_id=product_id, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Production", "Date", "Product", "Raw Mat (Rs.)", "Packaging (Rs.)", "Labour (Rs.)", "Gas/Power (Rs.)", "Total (Rs.)", "Good Output", "Cost/Packet (Rs.)", "Selling Price (Rs.)", "Margin/Packet (Rs.)", "Margin %"]
        table_rows = [
            [r["production_number"], r["date"], r["product_name"], r["raw_material_cost"], r["packaging_cost"], r["labour_cost"], r["gas_power_cost"], r["total_cost"], r["good_output"], r["cost_per_packet"], r["selling_price"], r["margin_per_packet"], r["margin_pct"]]
            for r in rows
        ]
        return _export_response(db, "COST", "Production Costing & Margin Report", "cost-report", headers, table_rows, export, current_user, date_from, date_to, currency_cols={3, 4, 5, 6, 7, 9, 10, 11})
    return {"items": rows}


@router.get("/stock")
@router.get("/stock/summary")
async def stock_report_endpoint(
    item_type: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = stock_service.get_stock_report(db, item_type=item_type, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Type", "Code", "Item", "Unit", "Opening", "Receipts", "Prod Issues", "Wastage", "Sales", "Adjustments", "Closing"]
        table_rows = [
            [r.item_type, r.item_code, r.item_name, r.unit, r.opening, r.receipts, r.production_issues, r.wastage, r.sales, r.adjustments, r.closing]
            for r in rows
        ]
        return _export_response(db, "STOCK_SUMMARY", "Stock Summary Report", "stock-summary", headers, table_rows, export, current_user, date_from, date_to)
    return {"items": rows}


@router.get("/stock/ledger")
async def stock_ledger_report_endpoint(
    item_id: str | None = Query(default=None),
    item_type: str | None = Query(default=None),
    movement_type: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    rows = stock_service.get_ledger(
        db=db, item_id=item_id, item_type=item_type, movement_type=movement_type, date_from=date_from, date_to=date_to
    )
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Date", "Type", "Code", "Item", "Movement", "Reference", "In", "Out", "Balance", "Unit", "Total Cost (Rs.)", "User"]
        table_rows = [
            [r.date.strftime("%d/%m/%Y %H:%M"), r.item_type, r.item_code, r.item_name, r.movement_type, r.reference, r.qty_in, r.qty_out, r.running_balance, r.unit, r.total_cost, r.user_name or "System"]
            for r in rows
        ]
        return _export_response(db, "STOCK_LEDGER", "Stock Ledger Report", "stock-ledger", headers, table_rows, export, current_user, date_from, date_to, currency_cols={10})
    return {"items": rows}


# ---------------------------------------------------------------------------
# Phase 4 Sales, GST, Purchases, Payments, Receivables, Ageing & Audit
# ---------------------------------------------------------------------------


@router.get("/sales")
async def sales_register_endpoint(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    customer_id: str | None = Query(default=None),
    product_id: str | None = Query(default=None),
    salesman_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    gst_type: str | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    data = report_service.get_sales_register(
        db=db, date_from=date_from, date_to=date_to, customer_id=customer_id, product_id=product_id, salesman_id=salesman_id, status_filter=status_filter, gst_type=gst_type
    )
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Invoice No", "Date", "Customer", "GSTIN", "Product", "Qty", "Rate", "Taxable", "CGST", "SGST", "IGST", "Total", "Salesman", "Dispatch", "Payment"]
        table_rows = [
            [r["invoice_number"], r["invoice_date"], r["customer_name"], r["customer_gstin"], r["product_name"], r["quantity"], r["rate"], r["taxable_value"], r["cgst"], r["sgst"], r["igst"], r["total"], r["salesman"], r["dispatch_status"], r["payment_status"]]
            for r in data["items"]
        ]
        s = data["summary"]
        return _export_response(db, "SALES_REGISTER", "Sales Register", "sales-register", headers, table_rows, export, current_user, date_from, date_to, currency_cols={6, 7, 8, 9, 10, 11}, summary_pairs=[("Total Taxable Sales (Rs.)", s["taxable_value"]), ("Total GST (Rs.)", s["total_gst"]), ("Gross Sales Total (Rs.)", s["gross_total"])])
    return data


@router.get("/sales/customer")
async def customer_sales_endpoint(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    rows = report_service.get_customer_sales_report(db, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Customer", "GSTIN", "Invoices", "Taxable Sales", "CGST", "SGST", "IGST", "Gross Sales", "Paid", "Outstanding"]
        table_rows = [[r["customer_name"], r["customer_gstin"], r["total_invoices"], r["taxable_sales"], r["cgst"], r["sgst"], r["igst"], r["gross_sales"], r["paid"], r["outstanding"]] for r in rows]
        return _export_response(db, "CUSTOMER_SALES", "Customer-wise Sales Report", "customer-sales", headers, table_rows, export, current_user, date_from, date_to, currency_cols={3, 4, 5, 6, 7, 8, 9})
    return {"items": rows}


@router.get("/sales/product")
async def product_sales_endpoint(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    rows = report_service.get_product_sales_report(db, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Code", "Product", "Quantity Sold", "Taxable Sales (Rs.)", "GST (Rs.)", "Total Sales (Rs.)"]
        table_rows = [[r["product_code"], r["product_name"], r["quantity_sold"], r["taxable_sales"], r["gst_amount"], r["total_sales"]] for r in rows]
        return _export_response(db, "PRODUCT_SALES", "Product-wise Sales Report", "product-sales", headers, table_rows, export, current_user, date_from, date_to, currency_cols={3, 4, 5})
    return {"items": rows}


@router.get("/gst/outward")
async def gst_outward_endpoint(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    data = report_service.get_gst_outward_report(db, date_from=date_from, date_to=date_to)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Supplier GSTIN", "Invoice No", "Date", "Customer", "Customer GSTIN", "B2B/B2C", "Place of Supply", "Taxable", "CGST", "SGST", "IGST", "Total Tax", "Invoice Total"]
        table_rows = [
            [r["supplier_gstin"], r["invoice_number"], r["invoice_date"], r["customer_name"], r["customer_gstin"], r["classification"], r["place_of_supply"], r["taxable_value"], r["cgst"], r["sgst"], r["igst"], r["total_tax"], r["invoice_total"]]
            for r in data["items"]
        ]
        s = data["summary"]
        return _export_response(db, "GST_OUTWARD", "GST Reporting / Export — Outward Supplies", "gst-outward-supplies", headers, table_rows, export, current_user, date_from, date_to, currency_cols={7, 8, 9, 10, 11, 12}, summary_pairs=[("Invoices", s["invoice_count"]), ("Taxable Sales (Rs.)", s["taxable_sales"]), ("Total GST (Rs.)", s["total_gst"]), ("Gross Value (Rs.)", s["gross_invoice_value"])])
    return data


@router.get("/purchases")
async def purchase_register_endpoint(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    supplier_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(report_readers),
):
    data = report_service.get_purchase_register(db, date_from=date_from, date_to=date_to, supplier_id=supplier_id, status_filter=status_filter)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Purchase No", "Date", "Supplier", "Material", "Qty", "Unit", "Rate", "Taxable", "Tax", "Total", "Batch", "Expiry", "Status"]
        table_rows = [[r["purchase_number"], r["date"], r["supplier_name"], r["material_name"], r["quantity"], r["unit"], r["rate"], r["taxable_amount"], r["tax"], r["total"], r["batch"], r["expiry"], r["status"]] for r in data["items"]]
        s = data["summary"]
        return _export_response(db, "PURCHASES", "Purchase Register", "purchase-register", headers, table_rows, export, current_user, date_from, date_to, currency_cols={6, 7, 8, 9}, summary_pairs=[("Total Purchases", s["total_purchases"]), ("Input Tax (Rs.)", s["input_tax"]), ("Total Purchase Value (Rs.)", s["total_purchase_value"])])
    return data


@router.get("/payments")
async def payment_report_endpoint(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    customer_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    data = report_service.get_payment_report(db, date_from=date_from, date_to=date_to, customer_id=customer_id, status_filter=status_filter)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Payment No", "Date", "Customer", "Method", "Reference", "Amount (Rs.)", "Allocated (Rs.)", "Unallocated (Rs.)", "Status"]
        table_rows = [[r["payment_number"], r["date"], r["customer_name"], r["payment_method"], r["reference_number"], r["amount"], r["allocated"], r["unallocated"], r["status"]] for r in data["items"]]
        s = data["summary"]
        return _export_response(db, "PAYMENTS", "Payments & Collections Report", "payments-report", headers, table_rows, export, current_user, date_from, date_to, currency_cols={5, 6, 7}, summary_pairs=[("Posted Collections (Rs.)", s["total_collected"]), ("Allocated (Rs.)", s["total_allocated"]), ("Unallocated (Rs.)", s["total_unallocated"])])
    return data


@router.get("/receivables")
async def receivables_report_endpoint(
    customer_id: str | None = Query(default=None),
    as_of_date: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    data = receivable_service.get_receivables_summary(db, customer_id=customer_id, as_of_date=as_of_date)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Customer Code", "Customer", "Invoices", "Invoiced (Rs.)", "Credited (Rs.)", "Paid (Rs.)", "Outstanding (Rs.)", "Overdue (Rs.)"]
        table_rows = [[r["customer_code"], r["customer_name"], r["invoice_count"], r["invoiced_total"], r["credited_total"], r["paid_total"], r["outstanding_total"], r["overdue_total"]] for r in data["customers"]]
        return _export_response(db, "RECEIVABLES", "Customer Receivables Report", "receivables-report", headers, table_rows, export, current_user, currency_cols={3, 4, 5, 6, 7}, summary_pairs=[("Total Outstanding (Rs.)", data["total_outstanding"]), ("Total Overdue (Rs.)", data["total_overdue"])])
    return data


@router.get("/receivables/ageing")
async def ageing_report_endpoint(
    customer_id: str | None = Query(default=None),
    as_of_date: date | None = Query(default=None),
    export: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    data = receivable_service.get_receivable_ageing(db, as_of_date=as_of_date, customer_id=customer_id)
    if export in {"csv", "excel", "xlsx", "pdf"}:
        headers = ["Customer Code", "Customer", "Current (Rs.)", "1-30 Days (Rs.)", "31-60 Days (Rs.)", "61-90 Days (Rs.)", "90+ Days (Rs.)", "Total (Rs.)"]
        table_rows = [[r["customer_code"], r["customer_name"], r["current"], r["days_1_30"], r["days_31_60"], r["days_61_90"], r["days_90_plus"], r["total"]] for r in data["items"]]
        g = data["grand_total"]
        table_rows.append(["", "Grand Total", g["current"], g["days_1_30"], g["days_31_60"], g["days_61_90"], g["days_90_plus"], g["total"]])
        return _export_response(db, "AGEING", "Receivable Ageing Report", "receivable-ageing", headers, table_rows, export, current_user, currency_cols={2, 3, 4, 5, 6, 7})
    return data


@router.get("/month-end")
async def month_end_report_endpoint(
    year: int = Query(..., ge=2020, le=2100),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    return reconciliation_service.get_month_end_report(db, year=year, month=month, user_id=current_user.id)


@router.get("/audit-summary")
async def audit_summary_endpoint(
    year: int = Query(..., ge=2020, le=2100),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
    _current_user: User = Depends(finance_report_readers),
):
    return report_service.get_audit_summary_report(db, year=year, month=month)


@router.get("/audit-package")
async def monthly_audit_package_zip(
    year: int = Query(..., ge=2020, le=2100),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
    current_user: User = Depends(finance_report_readers),
):
    zip_bytes = report_service.generate_monthly_audit_package_zip(
        db=db, year=year, month=month, generated_by=current_user.name, user_id=current_user.id
    )
    fname = f"O2A_Audit_Package_{year}_{month:02d}.zip"
    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )
