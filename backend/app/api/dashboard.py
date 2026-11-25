from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_active_user
from app.models.bom import BOM
from app.models.customer import Customer
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product
from app.models.raw_material import RawMaterial
from app.models.supplier import Supplier
from app.models.user import User

router = APIRouter()


@router.get("/stats")
async def get_dashboard_stats(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_active_user),
):
    return {
        "products": db.query(Product).filter(Product.is_active.is_(True)).count(),
        "customers": db.query(Customer).filter(Customer.is_active.is_(True)).count(),
        "raw_materials": db.query(RawMaterial).filter(RawMaterial.is_active.is_(True)).count(),
        "packaging_materials": db.query(PackagingMaterial).filter(PackagingMaterial.is_active.is_(True)).count(),
        "suppliers": db.query(Supplier).filter(Supplier.is_active.is_(True)).count(),
        "active_boms": db.query(BOM).filter(BOM.is_active.is_(True)).count(),
    }
