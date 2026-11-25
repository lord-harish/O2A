from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_active_user
from app.models.bom import BOM
from app.models.customer import Customer
from app.models.dispatch import Dispatch
from app.models.invoice import Invoice
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product
from app.models.raw_material import RawMaterial
from app.models.sales_order import SalesOrder
from app.models.supplier import Supplier
from app.models.user import User

router = APIRouter()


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
    }
