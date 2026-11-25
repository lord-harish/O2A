from __future__ import annotations

from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.supplier import Supplier
from app.schemas.supplier import SupplierCreate, SupplierUpdate


def get_suppliers(
    db: Session,
    search: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Supplier], int]:
    query = db.query(Supplier)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Supplier.name.ilike(term),
                Supplier.supplier_code.ilike(term),
                Supplier.phone.ilike(term),
                Supplier.city.ilike(term),
            )
        )
    if is_active is not None:
        query = query.filter(Supplier.is_active == is_active)

    total = query.count()
    items = query.order_by(Supplier.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_supplier(db: Session, supplier_id: str) -> Supplier | None:
    return db.query(Supplier).filter(Supplier.id == supplier_id).first()


def create_supplier(db: Session, data: SupplierCreate) -> Supplier:
    code = data.supplier_code.strip().upper()
    existing = db.query(Supplier).filter(Supplier.supplier_code == code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Supplier with code '{code}' already exists",
        )

    supplier = Supplier(
        id=str(uuid4()),
        supplier_code=code,
        name=data.name.strip(),
        phone=data.phone,
        email=data.email,
        address=data.address,
        city=data.city,
        state=data.state,
        pincode=data.pincode,
        gstin=data.gstin.upper() if data.gstin else None,
        is_active=True,
    )
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


def update_supplier(db: Session, supplier_id: str, data: SupplierUpdate) -> Supplier:
    supplier = get_supplier(db, supplier_id)
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    update_data = data.model_dump(exclude_unset=True)
    if "gstin" in update_data and update_data["gstin"]:
        update_data["gstin"] = update_data["gstin"].upper()

    for field, value in update_data.items():
        setattr(supplier, field, value)

    db.commit()
    db.refresh(supplier)
    return supplier


def update_supplier_status(db: Session, supplier_id: str, is_active: bool) -> Supplier:
    supplier = get_supplier(db, supplier_id)
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    supplier.is_active = is_active
    db.commit()
    db.refresh(supplier)
    return supplier
