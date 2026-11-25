from __future__ import annotations

from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session, joinedload

from app.models.dispatch import Dispatch
from app.models.invoice import Invoice
from app.models.payment import Payment
from app.models.product import Product
from app.models.production import ProductionConsumption, ProductionRun
from app.models.purchase import Purchase
from app.models.sales_order import SalesOrder
from app.services import receivable_service, reconciliation_service, stock_service


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def get_sales_dashboard(db: Session, ref_date: date | None = None) -> dict:
    today = ref_date or date.today()
    today_orders = db.query(SalesOrder).filter(SalesOrder.order_date == today).all()
    all_orders = db.query(SalesOrder).all()

    today_invoices = (
        db.query(Invoice)
        .filter(Invoice.invoice_date == today, Invoice.status.in_(["POSTED", "CREDITED"]))
        .all()
    )
    today_sales_amt = sum((Decimal(str(i.grand_total)) for i in today_invoices), Decimal("0.00"))

    return {
        "today_date": str(today),
        "today_orders": len(today_orders),
        "today_sales": float(_q2(today_sales_amt)),
        "pending_approval": sum(1 for o in all_orders if o.status in ("SUBMITTED", "UNDER_REVIEW")),
        "approved_ready_for_invoice": sum(1 for o in all_orders if o.status == "APPROVED"),
        "ready_for_dispatch": sum(1 for o in all_orders if o.status in ("INVOICED", "PARTIALLY_DISPATCHED")),
        "dispatched": sum(1 for o in all_orders if o.status == "DISPATCHED"),
        "posted_invoices_total": db.query(Invoice).filter(Invoice.status == "POSTED").count(),
        "posted_dispatches_total": db.query(Dispatch).filter(Dispatch.status == "POSTED").count(),
    }


def get_inventory_dashboard(db: Session) -> dict:
    balances = stock_service.get_all_inventory_balances(db)
    low_stock_items = [
        {
            "item_type": b.item_type,
            "item_id": b.item_id,
            "item_code": b.item_code,
            "item_name": b.item_name,
            "current_quantity": b.display_quantity,
            "unit": b.display_unit,
            "reorder_level": b.reorder_level,
        }
        for b in balances
        if b.is_low_stock
    ]
    fg_summary = stock_service.get_finished_goods_summary(db)
    fg_available_total = sum((Decimal(str(f.on_hand)) for f in fg_summary), Decimal("0.00"))

    rm_value = sum(
        (Decimal(str(b.current_quantity)) * Decimal(str(b.weighted_avg_cost)) for b in balances if b.item_type == "RAW_MATERIAL"),
        Decimal("0.00"),
    )
    pkg_value = sum(
        (Decimal(str(b.current_quantity)) * Decimal(str(b.weighted_avg_cost)) for b in balances if b.item_type == "PACKAGING"),
        Decimal("0.00"),
    )
    fg_value = sum(
        (Decimal(str(b.current_quantity)) * Decimal(str(b.weighted_avg_cost)) for b in balances if b.item_type == "FINISHED_GOOD"),
        Decimal("0.00"),
    )

    return {
        "low_stock_count": len(low_stock_items),
        "low_stock_items": low_stock_items,
        "finished_goods_on_hand": float(_q2(fg_available_total)),
        "finished_goods_summary": [f.model_dump() for f in fg_summary],
        "valuation": {
            "raw_materials": float(_q2(rm_value)),
            "packaging": float(_q2(pkg_value)),
            "finished_goods": float(_q2(fg_value)),
            "total": float(_q2(rm_value + pkg_value + fg_value)),
        },
    }


def get_production_dashboard(db: Session, ref_date: date | None = None) -> dict:
    today = ref_date or date.today()
    posted_runs = (
        db.query(ProductionRun)
        .options(joinedload(ProductionRun.product), joinedload(ProductionRun.consumptions))
        .filter(ProductionRun.status == "POSTED")
        .order_by(ProductionRun.production_date.desc(), ProductionRun.created_at.desc())
        .all()
    )
    today_runs = [r for r in posted_runs if r.production_date == today]
    today_output = sum((Decimal(str(r.actual_good_output)) for r in today_runs), Decimal("0.00"))
    total_output = sum((Decimal(str(r.actual_good_output)) for r in posted_runs), Decimal("0.00"))
    total_wastage = sum((Decimal(str(r.wastage_output)) for r in posted_runs), Decimal("0.00"))

    avg_cost = (
        sum((Decimal(str(r.cost_per_packet)) for r in posted_runs), Decimal("0.00")) / len(posted_runs)
        if posted_runs
        else Decimal("0.00")
    )

    variance_alerts: list[dict] = []
    high_alerts = 0
    medium_alerts = 0
    for r in posted_runs:
        if r.yield_flagged:
            sev = "HIGH" if abs(float(r.yield_variance_pct)) >= 5.0 else "MEDIUM"
            if sev == "HIGH":
                high_alerts += 1
            else:
                medium_alerts += 1
            variance_alerts.append(
                {
                    "production_run_id": r.id,
                    "production_number": r.production_number,
                    "product_name": r.product.name if r.product else "",
                    "type": "YIELD",
                    "label": "Yield Variance",
                    "variance_pct": float(r.yield_variance_pct),
                    "severity": sev,
                }
            )
        for c in r.consumptions:
            if c.is_flagged:
                sev = "HIGH" if abs(float(c.variance_percentage)) >= 5.0 else "MEDIUM"
                if sev == "HIGH":
                    high_alerts += 1
                else:
                    medium_alerts += 1
                variance_alerts.append(
                    {
                        "production_run_id": r.id,
                        "production_number": r.production_number,
                        "product_name": r.product.name if r.product else "",
                        "type": "MATERIAL",
                        "label": f"{c.material_name} Variance",
                        "variance_pct": float(c.variance_percentage),
                        "severity": sev,
                    }
                )

    # Product Cost vs Selling Price & Margin
    latest_by_product: dict[str, ProductionRun] = {}
    for r in posted_runs:
        if r.product_id not in latest_by_product:
            latest_by_product[r.product_id] = r

    product_margins: list[dict] = []
    for pid, run in latest_by_product.items():
        prod = run.product or db.query(Product).filter(Product.id == pid).first()
        sell = _q2(Decimal(str(prod.selling_price))) if prod else Decimal("0.00")
        cost = _q2(Decimal(str(run.cost_per_packet)))
        margin = _q2(sell - cost)
        margin_pct = _q2((margin / sell) * Decimal("100")) if sell > Decimal("0") else Decimal("0.00")
        product_margins.append(
            {
                "product_id": pid,
                "product_code": prod.product_code if prod else "",
                "product_name": f"{prod.name} {prod.pack_size or ''}".strip() if prod else "",
                "latest_production_number": run.production_number,
                "cost_per_packet": float(cost),
                "selling_price": float(sell),
                "margin_per_packet": float(margin),
                "margin_pct": float(margin_pct),
            }
        )

    return {
        "today_production_runs": len(today_runs),
        "today_good_output": float(_q2(today_output)),
        "total_runs_posted": len(posted_runs),
        "total_good_output": float(_q2(total_output)),
        "total_wastage": float(_q2(total_wastage)),
        "avg_cost_per_packet": float(_q2(avg_cost)),
        "variance_alert_count": len(variance_alerts),
        "high_alerts": high_alerts,
        "medium_alerts": medium_alerts,
        "variance_alerts": variance_alerts,
        "product_margins": product_margins,
    }


def get_receivables_dashboard(db: Session, ref_date: date | None = None) -> dict:
    today = ref_date or date.today()
    ar = receivable_service.get_receivables_summary(db, as_of_date=today)
    ageing = receivable_service.get_receivable_ageing(db, as_of_date=today)
    today_collections = sum(
        (
            Decimal(str(p.amount))
            for p in db.query(Payment).filter(Payment.payment_date == today, Payment.status == "POSTED").all()
        ),
        Decimal("0.00"),
    )
    return {
        "today_collections": float(_q2(today_collections)),
        "total_collected": ar["total_collected"],
        "total_outstanding": ar["total_outstanding"],
        "total_overdue": ar["total_overdue"],
        "ageing_buckets": ageing["grand_total"],
        "top_customers": ar["customers"][:5],
    }


def get_audit_dashboard(db: Session) -> dict:
    rec = reconciliation_service.run_system_reconciliation(db)
    return {
        "healthy": rec["healthy"],
        "overall_status": rec["overall_status"],
        "checks": [
            {
                "key": c["key"],
                "label": c["label"],
                "status": c["status"],
                "issue_count": c["issue_count"],
            }
            for c in rec["checks"]
        ],
    }


def get_owner_dashboard(db: Session, ref_date: date | None = None) -> dict:
    sales = get_sales_dashboard(db, ref_date=ref_date)
    inventory = get_inventory_dashboard(db)
    production = get_production_dashboard(db, ref_date=ref_date)
    receivables = get_receivables_dashboard(db, ref_date=ref_date)
    audit = get_audit_dashboard(db)
    return {
        "sales": sales,
        "inventory": inventory,
        "production": production,
        "receivables": receivables,
        "audit": audit,
        "posted_purchases": db.query(Purchase).filter(Purchase.status == "POSTED").count(),
    }
