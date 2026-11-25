from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.packaging_material import PackagingMaterial
from app.schemas.packaging_material import PackagingMaterialCreate, PackagingMaterialUpdate


def get_packaging_materials(
    db: Session,
    search: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[PackagingMaterial], int]:
    query = db.query(PackagingMaterial)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                PackagingMaterial.name.ilike(term),
                PackagingMaterial.material_code.ilike(term),
            )
        )
    if is_active is not None:
        query = query.filter(PackagingMaterial.is_active == is_active)

    total = query.count()
    items = query.order_by(PackagingMaterial.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_packaging_material(db: Session, material_id: str) -> PackagingMaterial | None:
    return db.query(PackagingMaterial).filter(PackagingMaterial.id == material_id).first()


def create_packaging_material(db: Session, data: PackagingMaterialCreate) -> PackagingMaterial:
    code = data.material_code.strip().upper()
    existing = db.query(PackagingMaterial).filter(PackagingMaterial.material_code == code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Packaging material with code '{code}' already exists",
        )

    material = PackagingMaterial(
        id=str(uuid4()),
        material_code=code,
        name=data.name.strip(),
        description=data.description,
        base_unit=data.base_unit,
        reorder_level=Decimal(str(data.reorder_level)).quantize(Decimal("0.01")),
        is_active=True,
    )
    db.add(material)
    db.commit()
    db.refresh(material)
    return material


def update_packaging_material(db: Session, material_id: str, data: PackagingMaterialUpdate) -> PackagingMaterial:
    material = get_packaging_material(db, material_id)
    if not material:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Packaging material not found")

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "reorder_level" and value is not None:
            setattr(material, field, Decimal(str(value)).quantize(Decimal("0.01")))
        else:
            setattr(material, field, value)

    db.commit()
    db.refresh(material)
    return material


def update_packaging_material_status(db: Session, material_id: str, is_active: bool) -> PackagingMaterial:
    material = get_packaging_material(db, material_id)
    if not material:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Packaging material not found")

    material.is_active = is_active
    db.commit()
    db.refresh(material)
    return material
