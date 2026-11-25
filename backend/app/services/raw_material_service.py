from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.raw_material import RawMaterial
from app.schemas.raw_material import RawMaterialCreate, RawMaterialUpdate


def get_raw_materials(
    db: Session,
    search: str | None = None,
    category: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[RawMaterial], int]:
    query = db.query(RawMaterial)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                RawMaterial.name.ilike(term),
                RawMaterial.material_code.ilike(term),
                RawMaterial.category.ilike(term),
            )
        )
    if category:
        query = query.filter(RawMaterial.category == category)
    if is_active is not None:
        query = query.filter(RawMaterial.is_active == is_active)

    total = query.count()
    items = query.order_by(RawMaterial.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_raw_material(db: Session, material_id: str) -> RawMaterial | None:
    return db.query(RawMaterial).filter(RawMaterial.id == material_id).first()


def create_raw_material(db: Session, data: RawMaterialCreate) -> RawMaterial:
    code = data.material_code.strip().upper()
    existing = db.query(RawMaterial).filter(RawMaterial.material_code == code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Raw material with code '{code}' already exists",
        )

    material = RawMaterial(
        id=str(uuid4()),
        material_code=code,
        name=data.name.strip(),
        description=data.description,
        category=data.category,
        base_unit=data.base_unit,
        reorder_level=Decimal(str(data.reorder_level)).quantize(Decimal("0.01")),
        is_active=True,
    )
    db.add(material)
    db.commit()
    db.refresh(material)
    return material


def update_raw_material(db: Session, material_id: str, data: RawMaterialUpdate) -> RawMaterial:
    material = get_raw_material(db, material_id)
    if not material:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Raw material not found")

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "reorder_level" and value is not None:
            setattr(material, field, Decimal(str(value)).quantize(Decimal("0.01")))
        else:
            setattr(material, field, value)

    db.commit()
    db.refresh(material)
    return material


def update_raw_material_status(db: Session, material_id: str, is_active: bool) -> RawMaterial:
    material = get_raw_material(db, material_id)
    if not material:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Raw material not found")

    material.is_active = is_active
    db.commit()
    db.refresh(material)
    return material
