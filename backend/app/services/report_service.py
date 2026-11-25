from __future__ import annotations

import csv
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO, StringIO
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZipFile

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session, joinedload

from app.models.customer import Customer
from app.models.dispatch import Dispatch
from app.models.invoice import Invoice, InvoiceItem
from app.models.payment import Payment
from app.models.product import Product
from app.models.production import ProductionRun
from app.models.purchase import Purchase, PurchaseItem
from app.models.report_snapshot import ReportSnapshot
from app.models.packaging_material import PackagingMaterial
from app.models.raw_material import RawMaterial
from app.models.sales_order import SalesOrder
from app.services import (
    audit_service,
    company_service,
    receivable_service,
    reconciliation_service,
    stock_service,
)


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def record_report_snapshot(
    db: Session,
    report_type: str,
    user_id: str | None,
    period: str | None = None,
    filters: dict | None = None,
) -> None:
    snap = ReportSnapshot(
        id=str(uuid4()),
        report_type=report_type,
        period=period,
        filters=filters,
        generated_by=user_id,
    )
    db.add(snap)
    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="REPORT_GENERATED",
        entity_type="REPORT",
        entity_id=snap.id,
        new_values={"report_type": report_type, "period": period, "filters": filters},
        commit=False,
    )
    db.commit()


# ---------------------------------------------------------------------------
# Phase 3 Production, Variance & Cost Reports (extended with Margin in Phase 4)
# ---------------------------------------------------------------------------


def get_production_report(
    db: Session,
    product_id: str | None = None,
    bom_id: str | None = None,
    created_by: str | None = None,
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
    if bom_id:
        query = query.filter(ProductionRun.bom_id == bom_id)
    if created_by:
        query = query.filter(ProductionRun.created_by == created_by)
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
            "wastage_output": float(r.wastage_output),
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
    company = company_service.get_or_create_company_settings(db)
    tol = Decimal(str(company.production_variance_tolerance or Decimal("3.00")))
    warn_cutoff = tol * Decimal("0.7")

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
            abs_pct = abs(Decimal(str(c.variance_percentage)))
            status_label = "FLAGGED" if c.is_flagged else ("WARNING" if abs_pct >= warn_cutoff and abs_pct > 0 else "NORMAL")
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
                    "tolerance": float(tol),
                    "status": status_label,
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

    out: list[dict] = []
    for r in query.order_by(ProductionRun.production_date.desc()).all():
        sell_price = _q2(Decimal(str(r.product.selling_price))) if r.product else Decimal("0.00")
        cost_pkt = _q2(Decimal(str(r.cost_per_packet)))
        margin = _q2(sell_price - cost_pkt)
        margin_pct = _q2((margin / sell_price) * Decimal("100")) if sell_price > Decimal("0") else Decimal("0.00")
        out.append(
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
                "cost_per_packet": float(cost_pkt),
                "selling_price": float(sell_price),
                "margin_per_packet": float(margin),
                "margin_pct": float(margin_pct),
            }
        )
    return out


# ---------------------------------------------------------------------------
# Phase 4 Sales, Customer, Product, GST, Purchase & Payment Reports
# ---------------------------------------------------------------------------


def get_sales_register(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    customer_id: str | None = None,
    product_id: str | None = None,
    salesman_id: str | None = None,
    status_filter: str | None = None,
    gst_type: str | None = None,
) -> dict:
    query = db.query(Invoice).options(
        joinedload(Invoice.customer),
        joinedload(Invoice.sales_order).joinedload(SalesOrder.salesman),
        joinedload(Invoice.items).joinedload(InvoiceItem.product),
    )
    if date_from:
        query = query.filter(Invoice.invoice_date >= date_from)
    if date_to:
        query = query.filter(Invoice.invoice_date <= date_to)
    if customer_id:
        query = query.filter(Invoice.customer_id == customer_id)
    if status_filter:
        query = query.filter(Invoice.status == status_filter)
    else:
        query = query.filter(Invoice.status.in_(["POSTED", "CREDITED"]))

    invoices = query.order_by(Invoice.invoice_date.desc(), Invoice.created_at.desc()).all()
    fin_map = receivable_service.get_invoices_financials_map(db, invoices)

    # Dispatched quantities keyed by (sales_order_id, product_id)
    rows: list[dict] = []
    tot_taxable = Decimal("0.00")
    tot_cgst = Decimal("0.00")
    tot_sgst = Decimal("0.00")
    tot_igst = Decimal("0.00")
    tot_gross = Decimal("0.00")

    for inv in invoices:
        so = inv.sales_order
        if salesman_id and (not so or so.salesman_id != salesman_id):
            continue
        is_igst = Decimal(str(inv.igst_amount)) > Decimal("0")
        if gst_type == "INTRA" and is_igst:
            continue
        if gst_type == "INTER" and not is_igst:
            continue

        fin = fin_map[inv.id]
        salesman_name = so.salesman.name if so and so.salesman else "—"
        dsp_status = so.status if so else "—"

        for item in inv.items:
            if product_id and item.product_id != product_id:
                continue
            rows.append(
                {
                    "invoice_id": inv.id,
                    "invoice_number": inv.invoice_number,
                    "invoice_date": str(inv.invoice_date),
                    "customer_name": inv.customer.name if inv.customer else "",
                    "customer_gstin": inv.customer.gstin if inv.customer else "URP",
                    "place_of_supply": inv.place_of_supply,
                    "product_name": item.description,
                    "quantity": float(item.quantity),
                    "rate": float(item.unit_price),
                    "taxable_value": float(item.taxable_value),
                    "cgst": float(item.cgst_amount),
                    "sgst": float(item.sgst_amount),
                    "igst": float(item.igst_amount),
                    "total": float(item.line_total),
                    "salesman": salesman_name,
                    "dispatch_status": dsp_status,
                    "payment_status": fin["payment_status"],
                    "outstanding": float(fin["outstanding_amount"]),
                }
            )
            tot_taxable += Decimal(str(item.taxable_value))
            tot_cgst += Decimal(str(item.cgst_amount))
            tot_sgst += Decimal(str(item.sgst_amount))
            tot_igst += Decimal(str(item.igst_amount))
            tot_gross += Decimal(str(item.line_total))

    return {
        "items": rows,
        "summary": {
            "line_count": len(rows),
            "taxable_value": float(_q2(tot_taxable)),
            "cgst": float(_q2(tot_cgst)),
            "sgst": float(_q2(tot_sgst)),
            "igst": float(_q2(tot_igst)),
            "total_gst": float(_q2(tot_cgst + tot_sgst + tot_igst)),
            "gross_total": float(_q2(tot_gross)),
        },
    }


def get_customer_sales_report(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[dict]:
    query = db.query(Invoice).options(joinedload(Invoice.customer)).filter(Invoice.status.in_(["POSTED", "CREDITED"]))
    if date_from:
        query = query.filter(Invoice.invoice_date >= date_from)
    if date_to:
        query = query.filter(Invoice.invoice_date <= date_to)

    invoices = query.all()
    fin_map = receivable_service.get_invoices_financials_map(db, invoices)

    agg: dict[str, dict] = {}
    for inv in invoices:
        fin = fin_map[inv.id]
        entry = agg.setdefault(
            inv.customer_id,
            {
                "customer_id": inv.customer_id,
                "customer_name": inv.customer.name if inv.customer else "",
                "customer_gstin": inv.customer.gstin if inv.customer else "",
                "total_invoices": 0,
                "taxable_sales": Decimal("0.00"),
                "cgst": Decimal("0.00"),
                "sgst": Decimal("0.00"),
                "igst": Decimal("0.00"),
                "gross_sales": Decimal("0.00"),
                "paid": Decimal("0.00"),
                "outstanding": Decimal("0.00"),
            },
        )
        entry["total_invoices"] += 1
        entry["taxable_sales"] += Decimal(str(inv.taxable_value))
        entry["cgst"] += Decimal(str(inv.cgst_amount))
        entry["sgst"] += Decimal(str(inv.sgst_amount))
        entry["igst"] += Decimal(str(inv.igst_amount))
        entry["gross_sales"] += Decimal(str(inv.grand_total))
        entry["paid"] += fin["paid_amount"]
        entry["outstanding"] += fin["outstanding_amount"]

    return [
        {
            "customer_id": c["customer_id"],
            "customer_name": c["customer_name"],
            "customer_gstin": c["customer_gstin"] or "URP",
            "total_invoices": c["total_invoices"],
            "taxable_sales": float(_q2(c["taxable_sales"])),
            "cgst": float(_q2(c["cgst"])),
            "sgst": float(_q2(c["sgst"])),
            "igst": float(_q2(c["igst"])),
            "gross_sales": float(_q2(c["gross_sales"])),
            "paid": float(_q2(c["paid"])),
            "outstanding": float(_q2(c["outstanding"])),
        }
        for c in sorted(agg.values(), key=lambda x: x["gross_sales"], reverse=True)
    ]


def get_product_sales_report(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[dict]:
    query = (
        db.query(InvoiceItem)
        .join(Invoice, InvoiceItem.invoice_id == Invoice.id)
        .options(joinedload(InvoiceItem.product))
        .filter(Invoice.status.in_(["POSTED", "CREDITED"]))
    )
    if date_from:
        query = query.filter(Invoice.invoice_date >= date_from)
    if date_to:
        query = query.filter(Invoice.invoice_date <= date_to)

    agg: dict[str, dict] = {}
    for item in query.all():
        entry = agg.setdefault(
            item.product_id,
            {
                "product_id": item.product_id,
                "product_code": item.product.product_code if item.product else "",
                "product_name": item.description,
                "quantity_sold": Decimal("0.00"),
                "taxable_sales": Decimal("0.00"),
                "gst_amount": Decimal("0.00"),
                "total_sales": Decimal("0.00"),
            },
        )
        entry["quantity_sold"] += Decimal(str(item.quantity))
        entry["taxable_sales"] += Decimal(str(item.taxable_value))
        entry["gst_amount"] += (
            Decimal(str(item.cgst_amount))
            + Decimal(str(item.sgst_amount))
            + Decimal(str(item.igst_amount))
        )
        entry["total_sales"] += Decimal(str(item.line_total))

    return [
        {
            "product_id": p["product_id"],
            "product_code": p["product_code"],
            "product_name": p["product_name"],
            "quantity_sold": float(_q2(p["quantity_sold"])),
            "taxable_sales": float(_q2(p["taxable_sales"])),
            "gst_amount": float(_q2(p["gst_amount"])),
            "total_sales": float(_q2(p["total_sales"])),
        }
        for p in sorted(agg.values(), key=lambda x: x["total_sales"], reverse=True)
    ]


def get_gst_outward_report(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> dict:
    company = company_service.get_or_create_company_settings(db)
    query = (
        db.query(Invoice)
        .options(joinedload(Invoice.customer), joinedload(Invoice.items))
        .filter(Invoice.status.in_(["POSTED", "CREDITED"]))
    )
    if date_from:
        query = query.filter(Invoice.invoice_date >= date_from)
    if date_to:
        query = query.filter(Invoice.invoice_date <= date_to)

    invoices = query.order_by(Invoice.invoice_date.desc()).all()

    items: list[dict] = []
    by_rate: dict[str, dict] = {}
    by_pos: dict[str, dict] = {}
    b2b_b2c: dict[str, dict] = {
        "B2B": {"classification": "B2B", "invoice_count": 0, "taxable_value": Decimal("0"), "total_tax": Decimal("0"), "invoice_total": Decimal("0")},
        "B2C": {"classification": "B2C", "invoice_count": 0, "taxable_value": Decimal("0"), "total_tax": Decimal("0"), "invoice_total": Decimal("0")},
    }

    tot_taxable = Decimal("0.00")
    tot_cgst = Decimal("0.00")
    tot_sgst = Decimal("0.00")
    tot_igst = Decimal("0.00")
    tot_gross = Decimal("0.00")

    for inv in invoices:
        cust_gstin = inv.customer.gstin if inv.customer else None
        b2_key = "B2B" if cust_gstin else "B2C"
        tax_type = "IGST (Inter-State)" if Decimal(str(inv.igst_amount)) > Decimal("0") else "CGST + SGST (Intra-State)"

        items.append(
            {
                "supplier_gstin": company.company_gstin or "UNREGISTERED",
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "invoice_date": str(inv.invoice_date),
                "customer_name": inv.customer.name if inv.customer else "",
                "customer_gstin": cust_gstin or "URP (B2C)",
                "classification": b2_key,
                "place_of_supply": inv.place_of_supply,
                "tax_type": tax_type,
                "taxable_value": float(inv.taxable_value),
                "cgst": float(inv.cgst_amount),
                "sgst": float(inv.sgst_amount),
                "igst": float(inv.igst_amount),
                "total_tax": float(inv.total_tax),
                "invoice_total": float(inv.grand_total),
            }
        )

        tot_taxable += Decimal(str(inv.taxable_value))
        tot_cgst += Decimal(str(inv.cgst_amount))
        tot_sgst += Decimal(str(inv.sgst_amount))
        tot_igst += Decimal(str(inv.igst_amount))
        tot_gross += Decimal(str(inv.grand_total))

        b2b_b2c[b2_key]["invoice_count"] += 1
        b2b_b2c[b2_key]["taxable_value"] += Decimal(str(inv.taxable_value))
        b2b_b2c[b2_key]["total_tax"] += Decimal(str(inv.total_tax))
        b2b_b2c[b2_key]["invoice_total"] += Decimal(str(inv.grand_total))

        pos_row = by_pos.setdefault(
            inv.place_of_supply,
            {"place_of_supply": inv.place_of_supply, "tax_type": tax_type, "invoice_count": 0, "taxable_value": Decimal("0"), "cgst": Decimal("0"), "sgst": Decimal("0"), "igst": Decimal("0"), "total": Decimal("0")},
        )
        pos_row["invoice_count"] += 1
        pos_row["taxable_value"] += Decimal(str(inv.taxable_value))
        pos_row["cgst"] += Decimal(str(inv.cgst_amount))
        pos_row["sgst"] += Decimal(str(inv.sgst_amount))
        pos_row["igst"] += Decimal(str(inv.igst_amount))
        pos_row["total"] += Decimal(str(inv.grand_total))

        for line in inv.items:
            rkey = f"{float(line.gst_rate):.2f}%"
            rr = by_rate.setdefault(
                rkey,
                {"gst_rate": float(line.gst_rate), "taxable_value": Decimal("0"), "cgst": Decimal("0"), "sgst": Decimal("0"), "igst": Decimal("0"), "total": Decimal("0")},
            )
            rr["taxable_value"] += Decimal(str(line.taxable_value))
            rr["cgst"] += Decimal(str(line.cgst_amount))
            rr["sgst"] += Decimal(str(line.sgst_amount))
            rr["igst"] += Decimal(str(line.igst_amount))
            rr["total"] += Decimal(str(line.line_total))

    return {
        "disclaimer": "GST Reporting / Export (GSTR-1 / GSTR-3B Ready Structure) — Internal Management Export Only",
        "items": items,
        "summary": {
            "invoice_count": len(invoices),
            "taxable_sales": float(_q2(tot_taxable)),
            "cgst": float(_q2(tot_cgst)),
            "sgst": float(_q2(tot_sgst)),
            "igst": float(_q2(tot_igst)),
            "total_gst": float(_q2(tot_cgst + tot_sgst + tot_igst)),
            "gross_invoice_value": float(_q2(tot_gross)),
        },
        "by_rate": [
            {k: (float(_q2(v)) if isinstance(v, Decimal) else v) for k, v in row.items()}
            for row in by_rate.values()
        ],
        "by_place_of_supply": [
            {k: (float(_q2(v)) if isinstance(v, Decimal) else v) for k, v in row.items()}
            for row in by_pos.values()
        ],
        "by_classification": [
            {k: (float(_q2(v)) if isinstance(v, Decimal) else v) for k, v in row.items()}
            for row in b2b_b2c.values()
        ],
    }


def get_purchase_register(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    supplier_id: str | None = None,
    status_filter: str | None = None,
) -> dict:
    query = db.query(Purchase).options(joinedload(Purchase.supplier), joinedload(Purchase.items))
    if date_from:
        query = query.filter(Purchase.purchase_date >= date_from)
    if date_to:
        query = query.filter(Purchase.purchase_date <= date_to)
    if supplier_id:
        query = query.filter(Purchase.supplier_id == supplier_id)
    if status_filter:
        query = query.filter(Purchase.status == status_filter)
    else:
        query = query.filter(Purchase.status == "POSTED")

    purchases = query.order_by(Purchase.purchase_date.desc()).all()
    rm_names = {r.id: r.name for r in db.query(RawMaterial).all()}
    pm_names = {p.id: p.name for p in db.query(PackagingMaterial).all()}

    rows: list[dict] = []
    tot_taxable = Decimal("0.00")
    tot_tax = Decimal("0.00")
    tot_val = Decimal("0.00")

    for po in purchases:
        for item in po.items:
            mat_name = rm_names.get(item.material_id, item.material_id) if item.material_type == "RAW_MATERIAL" else pm_names.get(item.material_id, item.material_id)
            rows.append(
                {
                    "purchase_id": po.id,
                    "purchase_number": po.purchase_number,
                    "date": str(po.purchase_date),
                    "supplier_name": po.supplier.name if po.supplier else "",
                    "material_type": item.material_type,
                    "material_name": mat_name,
                    "quantity": float(item.quantity),
                    "unit": item.unit,
                    "rate": float(item.unit_price),
                    "taxable_amount": float(item.taxable_amount),
                    "tax": float(item.tax_amount),
                    "total": float(item.total_amount),
                    "batch": item.batch_number or "—",
                    "expiry": str(item.expiry_date) if item.expiry_date else "—",
                    "status": po.status,
                }
            )
            tot_taxable += Decimal(str(item.taxable_amount))
            tot_tax += Decimal(str(item.tax_amount))
            tot_val += Decimal(str(item.total_amount))

    return {
        "items": rows,
        "summary": {
            "total_purchases": len(purchases),
            "taxable_purchases": float(_q2(tot_taxable)),
            "input_tax": float(_q2(tot_tax)),
            "total_purchase_value": float(_q2(tot_val)),
        },
    }


def get_payment_report(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    customer_id: str | None = None,
    status_filter: str | None = None,
) -> dict:
    query = db.query(Payment).options(joinedload(Payment.customer), joinedload(Payment.allocations))
    if date_from:
        query = query.filter(Payment.payment_date >= date_from)
    if date_to:
        query = query.filter(Payment.payment_date <= date_to)
    if customer_id:
        query = query.filter(Payment.customer_id == customer_id)
    if status_filter:
        query = query.filter(Payment.status == status_filter)

    payments = query.order_by(Payment.payment_date.desc(), Payment.created_at.desc()).all()
    rows: list[dict] = []
    tot_posted = Decimal("0.00")
    tot_allocated = Decimal("0.00")
    tot_unallocated = Decimal("0.00")

    for p in payments:
        amt = _q2(Decimal(str(p.amount)))
        alloc = sum((_q2(Decimal(str(a.allocated_amount))) for a in p.allocations), Decimal("0.00"))
        unalloc = max(Decimal("0.00"), _q2(amt - alloc))
        if p.status == "POSTED":
            tot_posted += amt
            tot_allocated += alloc
            tot_unallocated += unalloc
        rows.append(
            {
                "payment_id": p.id,
                "payment_number": p.payment_number,
                "date": str(p.payment_date),
                "customer_name": p.customer.name if p.customer else "",
                "payment_method": p.payment_method,
                "reference_number": p.reference_number or "—",
                "amount": float(amt),
                "allocated": float(alloc),
                "unallocated": float(unalloc),
                "status": p.status,
            }
        )

    return {
        "items": rows,
        "summary": {
            "payment_count": len([r for r in rows if r["status"] == "POSTED"]),
            "total_collected": float(_q2(tot_posted)),
            "total_allocated": float(_q2(tot_allocated)),
            "total_unallocated": float(_q2(tot_unallocated)),
        },
    }


def get_audit_summary_report(db: Session, year: int, month: int) -> dict:
    me = reconciliation_service.get_month_end_report(db, year, month)
    ar_age = receivable_service.get_receivable_ageing(db, as_of_date=date.fromisoformat(me["date_to"]))
    balances = stock_service.get_all_inventory_balances(db)

    rm_val = sum((Decimal(str(b.current_quantity)) * Decimal(str(b.weighted_avg_cost)) for b in balances if b.item_type == "RAW_MATERIAL"), Decimal("0.00"))
    pkg_val = sum((Decimal(str(b.current_quantity)) * Decimal(str(b.weighted_avg_cost)) for b in balances if b.item_type == "PACKAGING"), Decimal("0.00"))
    fg_val = sum((Decimal(str(b.current_quantity)) * Decimal(str(b.weighted_avg_cost)) for b in balances if b.item_type == "FINISHED_GOOD"), Decimal("0.00"))

    return {
        "period": me["period_label"],
        "year": year,
        "month": month,
        "sales": {
            "invoices": me["summary"]["invoice_count"],
            "taxable_sales": me["summary"]["taxable_sales"],
            "gst": me["summary"]["gst_total"],
            "gross_sales": me["summary"]["sales_total"],
        },
        "purchases": {
            "purchase_count": me["summary"]["purchase_count"],
            "purchase_value": me["summary"]["purchase_total"],
        },
        "production": {
            "runs": me["summary"]["production_runs"],
            "good_output": me["summary"]["good_output_packets"],
            "variance_alerts": me["summary"]["variance_alerts"],
        },
        "inventory": {
            "raw_materials_value": float(_q2(rm_val)),
            "packaging_value": float(_q2(pkg_val)),
            "finished_goods_value": float(_q2(fg_val)),
        },
        "collections": {"collected": me["summary"]["collections_total"]},
        "receivables": {
            "outstanding": me["summary"]["outstanding_total"],
            "overdue": me["summary"]["overdue_total"],
            "ageing_buckets": ar_age["grand_total"],
        },
        "checklist": me["checklist"],
        "ready_for_audit": me["ready_for_audit"],
        "status_label": me["status_label"],
    }


# ---------------------------------------------------------------------------
# Export Generators: CSV, Excel (.xlsx), PDF (ReportLab), Monthly Package ZIP
# ---------------------------------------------------------------------------


def export_csv(
    title: str,
    headers: list[str],
    rows: list[list],
    generated_by: str,
    company_name: str = "O2A — Order to Audit",
    period_label: str = "All Dates",
    filters_label: str = "None",
) -> bytes:
    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow([company_name, title])
    writer.writerow([f"Period: {period_label}", f"Filters: {filters_label}"])
    writer.writerow([f"Generated At: {datetime.now(timezone.utc).strftime('%d/%m/%Y %H:%M UTC')}", f"Generated By: {generated_by}"])
    writer.writerow([])
    writer.writerow(headers)
    for row in rows:
        writer.writerow(row)
    return buf.getvalue().encode("utf-8-sig")


def export_excel(
    title: str,
    headers: list[str],
    rows: list[list],
    generated_by: str,
    company_name: str = "O2A — Order to Audit",
    period_label: str = "All Dates",
    filters_label: str = "None",
    currency_cols: set[int] | None = None,
    summary_pairs: list[tuple[str, str | float | int]] | None = None,
) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = title[:31].replace("/", "-").replace(":", "")

    title_font = Font(bold=True, size=14, color="1E1B4B")
    meta_font = Font(size=9, color="475569")
    header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
    header_font = Font(bold=True, size=10, color="FFFFFF")
    total_fill = PatternFill(start_color="EEF2FF", end_color="EEF2FF", fill_type="solid")
    total_font = Font(bold=True, size=10, color="1E1B4B")

    ws.append([company_name])
    ws["A1"].font = title_font
    ws.append([f"{title} — Period: {period_label} | Filters: {filters_label}"])
    ws["A2"].font = meta_font
    ws.append([f"Generated: {datetime.now(timezone.utc).strftime('%d %b %Y %H:%M UTC')} | By: {generated_by}"])
    ws["A3"].font = meta_font
    ws.append([])

    header_row_idx = 5
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=header_row_idx, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center" if col_idx > 1 else "left", vertical="center")

    c_cols = currency_cols or set()
    for row in rows:
        ws.append(row)
        r_idx = ws.max_row
        for col_idx, val in enumerate(row):
            cell = ws.cell(row=r_idx, column=col_idx + 1)
            if col_idx in c_cols and isinstance(val, (int, float)):
                cell.number_format = '#,##0.00'
                cell.alignment = Alignment(horizontal="right")
            elif isinstance(val, (int, float)):
                cell.number_format = '#,##0.##'
                cell.alignment = Alignment(horizontal="right")

    if summary_pairs:
        ws.append([])
        for label, s_val in summary_pairs:
            ws.append([label, s_val])
            r_idx = ws.max_row
            ws.cell(row=r_idx, column=1).font = total_font
            ws.cell(row=r_idx, column=1).fill = total_fill
            c2 = ws.cell(row=r_idx, column=2)
            c2.font = total_font
            c2.fill = total_fill
            if isinstance(s_val, (int, float)):
                c2.number_format = '#,##0.00'
                c2.alignment = Alignment(horizontal="right")

    for col_idx in range(1, len(headers) + 1):
        col_letter = get_column_letter(col_idx)
        max_len = max((len(str(ws.cell(row=r, column=col_idx).value or "")) for r in range(header_row_idx, ws.max_row + 1)), default=12)
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 12), 42)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


def export_pdf(
    title: str,
    headers: list[str],
    rows: list[list],
    generated_by: str,
    company_name: str = "O2A — Order to Audit",
    period_label: str = "All Dates",
    filters_label: str = "None",
) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4), leftMargin=24, rightMargin=24, topMargin=28, bottomMargin=28)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph(f"<b>{company_name}</b>", styles["Title"]),
        Paragraph(f"<b>{title}</b> ({period_label})", styles["Heading2"]),
        Paragraph(
            f"Generated: {datetime.now(timezone.utc).strftime('%d %b %Y %H:%M UTC')} | By: {generated_by} | Filters: {filters_label}",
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
                ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(tbl)

    def _draw_page_num(canvas_obj, doc_obj):
        canvas_obj.setFont("Helvetica", 8)
        canvas_obj.setFillColor(colors.grey)
        canvas_obj.drawRightString(landscape(A4)[0] - 24, 14, f"Page {doc_obj.page}")

    doc.build(elements, onFirstPage=_draw_page_num, onLaterPages=_draw_page_num)
    return buf.getvalue()


def generate_monthly_audit_package_zip(
    db: Session,
    year: int,
    month: int,
    generated_by: str,
    user_id: str | None = None,
) -> bytes:
    """Builds 12 monthly audit reports (XLSX + PDF) bundled as a single ZIP archive."""
    from calendar import monthrange

    company = company_service.get_or_create_company_settings(db)
    start_d = date(year, month, 1)
    end_d = date(year, month, monthrange(year, month)[1])
    period_label = start_d.strftime("%B %Y")

    sales_reg = get_sales_register(db, date_from=start_d, date_to=end_d)
    gst_rep = get_gst_outward_report(db, date_from=start_d, date_to=end_d)
    pur_reg = get_purchase_register(db, date_from=start_d, date_to=end_d)
    stk_sum = stock_service.get_stock_report(db, date_from=start_d, date_to=end_d)
    stk_led = stock_service.get_ledger(db, date_from=start_d, date_to=end_d)
    prod_rep = get_production_report(db, date_from=start_d, date_to=end_d)
    var_rep = get_variance_report(db, date_from=start_d, date_to=end_d)
    cost_rep = get_cost_report(db, date_from=start_d, date_to=end_d)
    pay_rep = get_payment_report(db, date_from=start_d, date_to=end_d)
    ar_rep = receivable_service.get_receivables_summary(db, as_of_date=end_d)
    age_rep = receivable_service.get_receivable_ageing(db, as_of_date=end_d)
    aud_rep = get_audit_summary_report(db, year, month)

    specs = [
        (
            "01_Sales_Register",
            "Sales Register",
            ["Invoice No", "Date", "Customer", "Product", "Qty", "Rate", "Taxable", "CGST", "SGST", "IGST", "Total", "Pay Status"],
            [[r["invoice_number"], r["invoice_date"], r["customer_name"], r["product_name"], r["quantity"], r["rate"], r["taxable_value"], r["cgst"], r["sgst"], r["igst"], r["total"], r["payment_status"]] for r in sales_reg["items"]],
            {5, 6, 7, 8, 9, 10},
        ),
        (
            "02_GST_Outward_Supplies",
            "GST Outward Supplies",
            ["Invoice No", "Date", "Customer", "Customer GSTIN", "Type", "Place of Supply", "Taxable", "CGST", "SGST", "IGST", "Total Tax", "Invoice Total"],
            [[r["invoice_number"], r["invoice_date"], r["customer_name"], r["customer_gstin"], r["classification"], r["place_of_supply"], r["taxable_value"], r["cgst"], r["sgst"], r["igst"], r["total_tax"], r["invoice_total"]] for r in gst_rep["items"]],
            {6, 7, 8, 9, 10, 11},
        ),
        (
            "03_Purchase_Register",
            "Purchase Register",
            ["Purchase No", "Date", "Supplier", "Material", "Qty", "Unit", "Rate", "Taxable", "Tax", "Total", "Status"],
            [[r["purchase_number"], r["date"], r["supplier_name"], r["material_name"], r["quantity"], r["unit"], r["rate"], r["taxable_amount"], r["tax"], r["total"], r["status"]] for r in pur_reg["items"]],
            {6, 7, 8, 9},
        ),
        (
            "04_Stock_Summary",
            "Stock Summary",
            ["Type", "Code", "Item", "Unit", "Opening", "Receipts", "Prod Issues", "Wastage", "Sales", "Adjustments", "Closing"],
            [[r.item_type, r.item_code, r.item_name, r.unit, r.opening, r.receipts, r.production_issues, r.wastage, r.sales, r.adjustments, r.closing] for r in stk_sum],
            set(),
        ),
        (
            "05_Stock_Ledger",
            "Stock Ledger",
            ["Date", "Code", "Item", "Movement", "Reference", "Qty In", "Qty Out", "Balance", "Unit", "Total Cost"],
            [[str(r.date), r.item_code, r.item_name, r.movement_type, r.reference, r.qty_in, r.qty_out, r.running_balance, r.unit, r.total_cost] for r in stk_led],
            {9},
        ),
        (
            "06_Production_Report",
            "Production Report",
            ["Production No", "Date", "Product", "BOM v", "Batches", "Expected", "Good", "Yield %", "Yield Var %", "Total Cost", "Cost/Packet", "Status"],
            [[r["production_number"], r["date"], r["product_name"], r["bom_version"], r["batch_count"], r["expected_output"], r["actual_output"], r["yield_percentage"], r["yield_variance_pct"], r["total_cost"], r["cost_per_packet"], r["status"]] for r in prod_rep],
            {9, 10},
        ),
        (
            "07_Production_Variance",
            "Production Variance",
            ["Production No", "Date", "Product", "Material", "Planned", "Actual", "Unit", "Variance", "Var %", "Status"],
            [[r["production_number"], r["date"], r["product_name"], r["material_name"], r["planned"], r["actual"], r["unit"], r["variance"], r["variance_pct"], r["status"]] for r in var_rep],
            set(),
        ),
        (
            "08_Costing_Report",
            "Costing & Margin Report",
            ["Production No", "Product", "RM Cost", "Pkg Cost", "Labour", "Gas/Power", "Total Cost", "Output", "Cost/Pkt", "Selling", "Margin", "Margin %"],
            [[r["production_number"], r["product_name"], r["raw_material_cost"], r["packaging_cost"], r["labour_cost"], r["gas_power_cost"], r["total_cost"], r["good_output"], r["cost_per_packet"], r["selling_price"], r["margin_per_packet"], r["margin_pct"]] for r in cost_rep],
            {2, 3, 4, 5, 6, 8, 9, 10},
        ),
        (
            "09_Payments_Collections",
            "Payments & Collections",
            ["Payment No", "Date", "Customer", "Method", "Reference", "Amount", "Allocated", "Unallocated", "Status"],
            [[r["payment_number"], r["date"], r["customer_name"], r["payment_method"], r["reference_number"], r["amount"], r["allocated"], r["unallocated"], r["status"]] for r in pay_rep["items"]],
            {5, 6, 7},
        ),
        (
            "10_Receivables",
            "Customer Receivables",
            ["Customer Code", "Customer", "Invoices", "Invoiced", "Credited", "Paid", "Outstanding", "Overdue", "Unallocated"],
            [[r["customer_code"], r["customer_name"], r["invoice_count"], r["invoiced_total"], r["credited_total"], r["paid_total"], r["outstanding_total"], r["overdue_total"], r["unallocated_payments"]] for r in ar_rep["customers"]],
            {3, 4, 5, 6, 7, 8},
        ),
        (
            "11_Ageing",
            "Receivable Ageing",
            ["Customer Code", "Customer", "Current", "1-30 Days", "31-60 Days", "61-90 Days", "90+ Days", "Total"],
            [[r["customer_code"], r["customer_name"], r["current"], r["days_1_30"], r["days_31_60"], r["days_61_90"], r["days_90_plus"], r["total"]] for r in age_rep["items"]],
            {2, 3, 4, 5, 6, 7},
        ),
        (
            "12_Audit_Summary",
            "Monthly Audit Summary",
            ["Section", "Metric", "Value"],
            [
                ["Period", "Month / Year", aud_rep["period"]],
                ["Sales", "Posted Invoices", aud_rep["sales"]["invoices"]],
                ["Sales", "Taxable Sales (Rs.)", aud_rep["sales"]["taxable_sales"]],
                ["Sales", "GST Collected (Rs.)", aud_rep["sales"]["gst"]],
                ["Sales", "Gross Sales (Rs.)", aud_rep["sales"]["gross_sales"]],
                ["Purchases", "Purchase Value (Rs.)", aud_rep["purchases"]["purchase_value"]],
                ["Production", "Posted Runs", aud_rep["production"]["runs"]],
                ["Production", "Good Output (Packets)", aud_rep["production"]["good_output"]],
                ["Production", "Variance Alerts", aud_rep["production"]["variance_alerts"]],
                ["Collections", "Collected (Rs.)", aud_rep["collections"]["collected"]],
                ["Receivables", "Outstanding (Rs.)", aud_rep["receivables"]["outstanding"]],
                ["Audit Status", "Overall Status", aud_rep["status_label"]],
            ],
            set(),
        ),
    ]

    zip_buf = BytesIO()
    with ZipFile(zip_buf, "w", compression=ZIP_DEFLATED) as zf:
        for base_name, title, headers, rows, c_cols in specs:
            xlsx_bytes = export_excel(
                title=title,
                headers=headers,
                rows=rows,
                generated_by=generated_by,
                company_name=company.company_name,
                period_label=period_label,
                currency_cols=c_cols,
            )
            pdf_bytes = export_pdf(
                title=title,
                headers=headers,
                rows=rows,
                generated_by=generated_by,
                company_name=company.company_name,
                period_label=period_label,
            )
            zf.writestr(f"{base_name}.xlsx", xlsx_bytes)
            zf.writestr(f"{base_name}.pdf", pdf_bytes)

    record_report_snapshot(
        db=db,
        report_type="MONTHLY_AUDIT_PACKAGE_ZIP",
        user_id=user_id,
        period=f"{year}-{month:02d}",
        filters={"year": year, "month": month},
    )
    return zip_buf.getvalue()
