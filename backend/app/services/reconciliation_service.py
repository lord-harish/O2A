from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.credit_note import CreditNote
from app.models.dispatch import Dispatch, DispatchItem
from app.models.invoice import Invoice, InvoiceItem
from app.models.payment import Payment, PaymentAllocation
from app.models.product import Product
from app.models.production import ProductionConsumption, ProductionRun
from app.models.purchase import Purchase, PurchaseItem
from app.models.raw_material import RawMaterial
from app.models.packaging_material import PackagingMaterial
from app.models.stock_balance import StockBalance
from app.models.stock_movement import StockMovement
from app.services import audit_service, receivable_service, stock_service, unit_service


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _find_duplicates(db: Session, model_col) -> list[str]:
    rows = (
        db.query(model_col, func.count(model_col))
        .group_by(model_col)
        .having(func.count(model_col) > 1)
        .all()
    )
    return [r[0] for r in rows if r[0]]


def run_system_reconciliation(db: Session) -> dict:
    """Executes cross-module financial, inventory, and integrity reconciliations."""
    checks: list[dict] = []

    # 1. Sales <-> Dispatch
    posted_invoices = (
        db.query(Invoice)
        .options(joinedload(Invoice.items))
        .filter(Invoice.status.in_(["POSTED", "CREDITED"]))
        .all()
    )
    sales_dispatch_issues: list[dict] = []
    for inv in posted_invoices:
        inv_qty = sum((Decimal(str(it.quantity)) for it in inv.items), Decimal("0"))
        dsp_qty = (
            db.query(func.coalesce(func.sum(DispatchItem.quantity), 0))
            .join(Dispatch, DispatchItem.dispatch_id == Dispatch.id)
            .filter(Dispatch.invoice_id == inv.id, Dispatch.status == "POSTED")
            .scalar()
        )
        dsp_dec = Decimal(str(dsp_qty or 0))
        if dsp_dec > inv_qty + Decimal("0.01"):
            sales_dispatch_issues.append(
                {
                    "entity_type": "INVOICE",
                    "entity_id": inv.id,
                    "reference": inv.invoice_number,
                    "detail": f"Dispatched {dsp_dec} exceeds invoiced {inv_qty}",
                }
            )
    checks.append(
        {
            "key": "sales_dispatch",
            "label": "Sales ↔ Dispatch",
            "status": "OK" if not sales_dispatch_issues else "MISMATCH",
            "checked_count": len(posted_invoices),
            "issue_count": len(sales_dispatch_issues),
            "issues": sales_dispatch_issues,
        }
    )

    # 2. Dispatch <-> Stock
    posted_dispatches = (
        db.query(Dispatch)
        .options(joinedload(Dispatch.items))
        .filter(Dispatch.status == "POSTED")
        .all()
    )
    dispatch_stock_issues: list[dict] = []
    for dsp in posted_dispatches:
        expected_out = sum((Decimal(str(it.quantity)) for it in dsp.items), Decimal("0"))
        actual_mov = (
            db.query(func.coalesce(func.sum(StockMovement.quantity), 0))
            .filter(StockMovement.source_type == "DISPATCH", StockMovement.source_id == dsp.id)
            .scalar()
        )
        actual_out = abs(Decimal(str(actual_mov or 0)))
        if abs(expected_out - actual_out) > Decimal("0.01"):
            dispatch_stock_issues.append(
                {
                    "entity_type": "DISPATCH",
                    "entity_id": dsp.id,
                    "reference": dsp.dispatch_number,
                    "detail": f"Dispatch qty {expected_out} != stock out {actual_out}",
                }
            )
    checks.append(
        {
            "key": "dispatch_stock",
            "label": "Dispatch ↔ Stock",
            "status": "OK" if not dispatch_stock_issues else "MISMATCH",
            "checked_count": len(posted_dispatches),
            "issue_count": len(dispatch_stock_issues),
            "issues": dispatch_stock_issues,
        }
    )

    # 3. Purchase <-> Stock
    posted_purchases = (
        db.query(Purchase)
        .options(joinedload(Purchase.items))
        .filter(Purchase.status == "POSTED")
        .all()
    )
    purchase_stock_issues: list[dict] = []
    rm_units = {r.id: r.base_unit for r in db.query(RawMaterial).all()}
    pm_units = {p.id: p.base_unit for p in db.query(PackagingMaterial).all()}
    for po in posted_purchases:
        expected_base = Decimal("0")
        for it in po.items:
            bu = rm_units.get(it.material_id, it.unit) if it.material_type == "RAW_MATERIAL" else pm_units.get(it.material_id, it.unit)
            expected_base += unit_service.convert_decimal(Decimal(str(it.quantity)), it.unit, bu) if it.unit != bu else Decimal(str(it.quantity))
        actual_in = Decimal(
            str(
                db.query(func.coalesce(func.sum(StockMovement.quantity), 0))
                .filter(StockMovement.source_type == "PURCHASE", StockMovement.source_id == po.id)
                .scalar()
                or 0
            )
        )
        if abs(expected_base - actual_in) > Decimal("0.1"):
            purchase_stock_issues.append(
                {
                    "entity_type": "PURCHASE",
                    "entity_id": po.id,
                    "reference": po.purchase_number,
                    "detail": f"Purchase base qty {expected_base} != stock receipt {actual_in}",
                }
            )
    checks.append(
        {
            "key": "purchase_stock",
            "label": "Purchase ↔ Stock",
            "status": "OK" if not purchase_stock_issues else "MISMATCH",
            "checked_count": len(posted_purchases),
            "issue_count": len(purchase_stock_issues),
            "issues": purchase_stock_issues,
        }
    )

    # 4. Production <-> Stock & Costing
    posted_runs = (
        db.query(ProductionRun)
        .options(joinedload(ProductionRun.consumptions), joinedload(ProductionRun.cost_details))
        .filter(ProductionRun.status == "POSTED")
        .all()
    )
    prod_stock_issues: list[dict] = []
    prod_cost_issues: list[dict] = []
    for run in posted_runs:
        fg_mov = Decimal(
            str(
                db.query(func.coalesce(func.sum(StockMovement.quantity), 0))
                .filter(
                    StockMovement.source_type.in_(["PRODUCTION", "PRODUCTION_RUN"]),
                    StockMovement.source_id == run.id,
                    StockMovement.item_type == "FINISHED_GOOD",
                    StockMovement.movement_type == "PRODUCTION_OUTPUT",
                )
                .scalar()
                or 0
            )
        )
        if abs(Decimal(str(run.actual_good_output)) - fg_mov) > Decimal("0.01"):
            prod_stock_issues.append(
                {
                    "entity_type": "PRODUCTION_RUN",
                    "entity_id": run.id,
                    "reference": run.production_number,
                    "detail": f"Good output {run.actual_good_output} != FG movement {fg_mov}",
                }
            )
        expected_total = _q2(
            Decimal(str(run.total_material_cost))
            + Decimal(str(run.total_packaging_cost))
            + Decimal(str(run.total_overhead_cost))
        )
        if abs(_q2(Decimal(str(run.total_production_cost))) - expected_total) > Decimal("0.02"):
            prod_cost_issues.append(
                {
                    "entity_type": "PRODUCTION_RUN",
                    "entity_id": run.id,
                    "reference": run.production_number,
                    "detail": f"Cost sum {expected_total} != total_production_cost {run.total_production_cost}",
                }
            )
    checks.append(
        {
            "key": "production_stock",
            "label": "Production ↔ Stock",
            "status": "OK" if not prod_stock_issues else "MISMATCH",
            "checked_count": len(posted_runs),
            "issue_count": len(prod_stock_issues),
            "issues": prod_stock_issues,
        }
    )
    checks.append(
        {
            "key": "production_costing",
            "label": "Production ↔ Costing",
            "status": "OK" if not prod_cost_issues else "MISMATCH",
            "checked_count": len(posted_runs),
            "issue_count": len(prod_cost_issues),
            "issues": prod_cost_issues,
        }
    )

    # 5. Invoice <-> Payments & Credit Notes
    fin_map = receivable_service.get_invoices_financials_map(db, posted_invoices)
    ar_issues: list[dict] = []
    for inv in posted_invoices:
        fin = fin_map[inv.id]
        grand = _q2(Decimal(str(inv.grand_total)))
        reconciled_outstanding = _q2(grand - fin["paid_amount"] - fin["credited_amount"])
        if reconciled_outstanding < Decimal("-0.05"):
            ar_issues.append(
                {
                    "entity_type": "INVOICE",
                    "entity_id": inv.id,
                    "reference": inv.invoice_number,
                    "detail": f"Over-settled invoice ({inv.invoice_number}): paid+credited exceeds grand total",
                }
            )
        inv_tax_sum = _q2(
            Decimal(str(inv.taxable_value))
            + Decimal(str(inv.cgst_amount))
            + Decimal(str(inv.sgst_amount))
            + Decimal(str(inv.igst_amount))
        )
        if abs(inv_tax_sum - grand) > Decimal("0.10"):
            ar_issues.append(
                {
                    "entity_type": "INVOICE",
                    "entity_id": inv.id,
                    "reference": inv.invoice_number,
                    "detail": f"GST total mismatch ({inv_tax_sum} != {grand})",
                }
            )
    # Check payments not over-allocated
    for pay in db.query(Payment).options(joinedload(Payment.allocations)).filter(Payment.status == "POSTED").all():
        alloc_sum = sum((_q2(Decimal(str(a.allocated_amount))) for a in pay.allocations), Decimal("0.00"))
        if alloc_sum > _q2(Decimal(str(pay.amount))) + Decimal("0.01"):
            ar_issues.append(
                {
                    "entity_type": "PAYMENT",
                    "entity_id": pay.id,
                    "reference": pay.payment_number,
                    "detail": f"Allocated {alloc_sum} exceeds payment amount {pay.amount}",
                }
            )
    checks.append(
        {
            "key": "invoice_payments",
            "label": "Invoice ↔ Payments",
            "status": "OK" if not ar_issues else "MISMATCH",
            "checked_count": len(posted_invoices),
            "issue_count": len(ar_issues),
            "issues": ar_issues,
        }
    )

    # 6. Stock Balance <-> Stock Ledger + Negative Stock
    stock_rec = stock_service.reconcile_stock(db)
    stock_issues: list[dict] = []
    for item in stock_rec:
        if item.status != "OK":
            stock_issues.append(
                {
                    "entity_type": item.item_type,
                    "entity_id": item.item_id,
                    "reference": item.item_code,
                    "detail": f"Cache {item.cached_balance} != Ledger {item.ledger_balance} ({item.unit})",
                }
            )
        if item.ledger_balance < -0.0001:
            stock_issues.append(
                {
                    "entity_type": item.item_type,
                    "entity_id": item.item_id,
                    "reference": item.item_code,
                    "detail": f"Negative stock balance: {item.ledger_balance} {item.unit}",
                }
            )
    checks.append(
        {
            "key": "stock_ledger",
            "label": "Stock Balance ↔ Ledger",
            "status": "OK" if not stock_issues else "MISMATCH",
            "checked_count": len(stock_rec),
            "issue_count": len(stock_issues),
            "issues": stock_issues,
        }
    )

    # 7. Data Integrity (Duplicates & Orphaned Movements)
    integrity_issues: list[dict] = []
    for label, dupes in [
        ("Duplicate invoice number", _find_duplicates(db, Invoice.invoice_number)),
        ("Duplicate production number", _find_duplicates(db, ProductionRun.production_number)),
        ("Duplicate payment number", _find_duplicates(db, Payment.payment_number)),
    ]:
        for d in dupes:
            integrity_issues.append(
                {"entity_type": "INTEGRITY", "entity_id": d, "reference": d, "detail": f"{label}: {d}"}
            )

    orphans = (
        db.query(StockMovement)
        .filter(
            StockMovement.source_type.in_(["DISPATCH", "PURCHASE", "PRODUCTION", "PRODUCTION_RUN", "CREDIT_NOTE"]),
            StockMovement.source_id.is_(None),
        )
        .all()
    )
    for o in orphans:
        integrity_issues.append(
            {
                "entity_type": "STOCK_MOVEMENT",
                "entity_id": o.id,
                "reference": o.movement_type,
                "detail": f"Missing source_id on {o.source_type} movement",
            }
        )

    checks.append(
        {
            "key": "data_integrity",
            "label": "Data Integrity & Uniqueness",
            "status": "OK" if not integrity_issues else "MISMATCH",
            "checked_count": 4,
            "issue_count": len(integrity_issues),
            "issues": integrity_issues,
        }
    )

    healthy = all(c["status"] == "OK" for c in checks)
    return {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "healthy": healthy,
        "overall_status": "Ready for Audit" if healthy else "Action Required",
        "checks": checks,
    }


def get_month_end_report(db: Session, year: int, month: int, user_id: str | None = None) -> dict:
    start_date = date(year, month, 1)
    end_date = date(year, month, monthrange(year, month)[1])

    invoices = (
        db.query(Invoice)
        .filter(Invoice.invoice_date >= start_date, Invoice.invoice_date <= end_date, Invoice.status.in_(["POSTED", "CREDITED"]))
        .all()
    )
    purchases = (
        db.query(Purchase)
        .filter(Purchase.purchase_date >= start_date, Purchase.purchase_date <= end_date, Purchase.status == "POSTED")
        .all()
    )
    payments = (
        db.query(Payment)
        .filter(Payment.payment_date >= start_date, Payment.payment_date <= end_date, Payment.status == "POSTED")
        .all()
    )
    runs = (
        db.query(ProductionRun)
        .options(joinedload(ProductionRun.consumptions))
        .filter(ProductionRun.production_date >= start_date, ProductionRun.production_date <= end_date, ProductionRun.status == "POSTED")
        .all()
    )

    sales_total = sum((Decimal(str(i.grand_total)) for i in invoices), Decimal("0.00"))
    taxable_sales = sum((Decimal(str(i.taxable_value)) for i in invoices), Decimal("0.00"))
    gst_total = sum((Decimal(str(i.total_tax)) for i in invoices), Decimal("0.00"))
    purchase_total = sum((Decimal(str(p.total_amount)) for p in purchases), Decimal("0.00"))
    collections_total = sum((Decimal(str(p.amount)) for p in payments), Decimal("0.00"))
    good_output = sum((Decimal(str(r.actual_good_output)) for r in runs), Decimal("0.00"))
    batches = sum((Decimal(str(r.batch_count)) for r in runs), Decimal("0.00"))
    variance_alerts = sum(
        (1 if r.yield_flagged else 0) + sum(1 for c in r.consumptions if c.is_flagged) for r in runs
    )

    ar = receivable_service.get_receivables_summary(db, as_of_date=end_date)
    sys_rec = run_system_reconciliation(db)

    unallocated_count = 0
    for p in payments:
        alloc_sum = sum((Decimal(str(a.allocated_amount)) for a in p.allocations), Decimal("0.00"))
        if alloc_sum <= Decimal(str(p.amount)):
            # Cleanly allocated OR clearly marked unallocated
            pass
        else:
            unallocated_count += 1

    checklist = [
        {"key": "sales", "label": "Sales & Invoices reconciled", "passed": next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "sales_dispatch")},
        {"key": "gst", "label": "GST tax calculations & totals reconciled", "passed": all(abs(Decimal(str(i.taxable_value)) + Decimal(str(i.total_tax)) - Decimal(str(i.grand_total))) <= Decimal("0.10") for i in invoices)},
        {"key": "stock", "label": "Stock balances & movements reconciled (no negative stock)", "passed": next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "stock_ledger") and next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "dispatch_stock") and next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "purchase_stock")},
        {"key": "production", "label": "Production runs, movements & costing reconciled", "passed": next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "production_stock") and next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "production_costing")},
        {"key": "payments", "label": "Payments, allocations & receivables reconciled", "passed": next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "invoice_payments") and unallocated_count == 0},
        {"key": "integrity", "label": "No duplicate numbers or orphaned ledger entries", "passed": next(c["status"] == "OK" for c in sys_rec["checks"] if c["key"] == "data_integrity")},
    ]
    ready = all(c["passed"] for c in checklist)

    if user_id:
        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="MONTH_END_RECONCILED" if ready else "STOCK_RECONCILIATION_FAILED",
            entity_type="MONTH_END",
            entity_id=f"{year}-{month:02d}",
            new_values={"ready": ready, "period": f"{year}-{month:02d}"},
        )

    return {
        "year": year,
        "month": month,
        "period_label": start_date.strftime("%B %Y"),
        "date_from": str(start_date),
        "date_to": str(end_date),
        "summary": {
            "invoice_count": len(invoices),
            "taxable_sales": float(_q2(taxable_sales)),
            "gst_total": float(_q2(gst_total)),
            "sales_total": float(_q2(sales_total)),
            "purchase_count": len(purchases),
            "purchase_total": float(_q2(purchase_total)),
            "collections_total": float(_q2(collections_total)),
            "outstanding_total": ar["total_outstanding"],
            "overdue_total": ar["total_overdue"],
            "production_runs": len(runs),
            "production_batches": float(_q2(batches)),
            "good_output_packets": float(_q2(good_output)),
            "variance_alerts": variance_alerts,
        },
        "checklist": checklist,
        "reconciliation": sys_rec,
        "ready_for_audit": ready,
        "status_label": "Ready for Audit" if ready else "Action Required",
    }
