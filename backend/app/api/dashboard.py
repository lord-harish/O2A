from __future__ import annotations

from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker, get_current_active_user
from app.models.bom import BOM
from app.models.customer import Customer
from app.models.dispatch import Dispatch
from app.models.invoice import Invoice
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product
from app.models.production import ProductionConsumption, ProductionRun
from app.models.purchase import Purchase
from app.models.raw_material import RawMaterial
from app.models.sales_order import SalesOrder
from app.models.supplier import Supplier
from app.models.user import User
from app.services import dashboard_service

router = APIRouter()

owner_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR"])
sales_dash_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR", "SALESMAN"])
inv_dash_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR", "PRODUCTION"])
prod_dash_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR", "PRODUCTION"])
audit_dash_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR"])


@router.get("/stats")
async def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    is_salesman_only = any(r.name.upper() == "SALESMAN" for r in current_user.roles) and not any(
        r.name.upper() in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR", "PRODUCTION")
        for r in current_user.roles
    )

    orders_query = db.query(SalesOrder)
    if is_salesman_only:
        orders_query = orders_query.filter(SalesOrder.salesman_id == current_user.id)

    pending_orders = orders_query.filter(
        SalesOrder.status.in_(["SUBMITTED", "UNDER_REVIEW"])
    ).count()
    total_orders = orders_query.count()

    posted_runs = db.query(ProductionRun).filter(ProductionRun.status == "POSTED").all()
    total_good_output = sum((Decimal(str(r.actual_good_output)) for r in posted_runs), Decimal("0"))
    total_wastage = sum((Decimal(str(r.wastage_output)) for r in posted_runs), Decimal("0"))
    avg_cost = (
        sum((Decimal(str(r.cost_per_packet)) for r in posted_runs), Decimal("0")) / len(posted_runs)
        if posted_runs
        else Decimal("0")
    )
    yield_alerts = sum(1 for r in posted_runs if r.yield_flagged)
    material_alerts = (
        db.query(ProductionConsumption)
        .join(ProductionRun, ProductionConsumption.production_run_id == ProductionRun.id)
        .filter(ProductionRun.status == "POSTED", ProductionConsumption.is_flagged.is_(True))
        .count()
    )

    return {
        "products": db.query(Product).filter(Product.is_active.is_(True)).count(),
        "customers": db.query(Customer).filter(Customer.is_active.is_(True)).count(),
        "raw_materials": db.query(RawMaterial).filter(RawMaterial.is_active.is_(True)).count(),
        "packaging_materials": db.query(PackagingMaterial).filter(PackagingMaterial.is_active.is_(True)).count(),
        "suppliers": db.query(Supplier).filter(Supplier.is_active.is_(True)).count(),
        "active_boms": db.query(BOM).filter(BOM.is_active.is_(True)).count(),
        "pending_orders": pending_orders,
        "total_orders": total_orders,
        "posted_invoices": db.query(Invoice).filter(Invoice.status == "POSTED").count(),
        "posted_dispatches": db.query(Dispatch).filter(Dispatch.status == "POSTED").count(),
        "posted_purchases": db.query(Purchase).filter(Purchase.status == "POSTED").count(),
        "production_runs_posted": len(posted_runs),
        "production_good_output": float(total_good_output),
        "production_wastage": float(total_wastage),
        "variance_alerts": yield_alerts + material_alerts,
        "avg_cost_per_packet": float(round(avg_cost, 2)),
    }


@router.get("/owner")
async def get_owner_dashboard(
    db: Session = Depends(get_db),
    _current_user: User = Depends(owner_readers),
):
    return dashboard_service.get_owner_dashboard(db)


@router.get("/sales")
async def get_sales_dashboard(
    db: Session = Depends(get_db),
    _current_user: User = Depends(sales_dash_readers),
):
    return dashboard_service.get_sales_dashboard(db)


@router.get("/inventory")
async def get_inventory_dashboard(
    db: Session = Depends(get_db),
    _current_user: User = Depends(inv_dash_readers),
):
    return dashboard_service.get_inventory_dashboard(db)


@router.get("/production")
async def get_production_dashboard(
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_dash_readers),
):
    return dashboard_service.get_production_dashboard(db)


@router.get("/receivables")
async def get_receivables_dashboard(
    db: Session = Depends(get_db),
    _current_user: User = Depends(owner_readers),
):
    return dashboard_service.get_receivables_dashboard(db)


@router.get("/audit")
async def get_audit_dashboard(
    db: Session = Depends(get_db),
    _current_user: User = Depends(audit_dash_readers),
):
    return dashboard_service.get_audit_dashboard(db)
