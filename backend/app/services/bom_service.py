from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.bom import BOM, BOMItem
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product
from app.models.raw_material import RawMaterial
from app.schemas.bom import BOMCreate, BOMItemCreate, BOMResponse, BOMItemResponse, BOMUpdate


def _validate_items(db: Session, items: list[BOMItemCreate]) -> None:
    for item in items:
        if item.material_type == "RAW_MATERIAL":
            exists = db.query(RawMaterial.id).filter(RawMaterial.id == item.material_id).first()
            if not exists:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Raw material '{item.material_id}' not found",
                )
        elif item.material_type == "PACKAGING":
            exists = db.query(PackagingMaterial.id).filter(PackagingMaterial.id == item.material_id).first()
            if not exists:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Packaging material '{item.material_id}' not found",
                )


def serialize_bom(db: Session, bom: BOM) -> BOMResponse:
    rm_ids = [i.material_id for i in bom.items if i.material_type == "RAW_MATERIAL"]
    pkg_ids = [i.material_id for i in bom.items if i.material_type == "PACKAGING"]

    rm_names: dict[str, str] = {}
    if rm_ids:
        for row in db.query(RawMaterial.id, RawMaterial.name).filter(RawMaterial.id.in_(rm_ids)).all():
            rm_names[row[0]] = row[1]

    pkg_names: dict[str, str] = {}
    if pkg_ids:
        for row in db.query(PackagingMaterial.id, PackagingMaterial.name).filter(PackagingMaterial.id.in_(pkg_ids)).all():
            pkg_names[row[0]] = row[1]

    item_responses = []
    for item in bom.items:
        mat_name = (
            rm_names.get(item.material_id)
            if item.material_type == "RAW_MATERIAL"
            else pkg_names.get(item.material_id)
        )
        item_responses.append(
            BOMItemResponse(
                id=item.id,
                bom_id=item.bom_id,
                material_type=item.material_type,
                material_id=item.material_id,
                material_name=mat_name,
                quantity=float(item.quantity),
                unit=item.unit,
            )
        )

    product_name = bom.product.name if bom.product else None
    return BOMResponse(
        id=bom.id,
        bom_code=bom.bom_code,
        product_id=bom.product_id,
        product_name=product_name,
        batch_size=float(bom.batch_size),
        batch_unit=bom.batch_unit,
        expected_output=float(bom.expected_output),
        output_unit=bom.output_unit,
        version=bom.version,
        is_active=bom.is_active,
        items=item_responses,
        created_at=bom.created_at,
        updated_at=bom.updated_at,
    )


def get_boms(
    db: Session,
    search: str | None = None,
    product_id: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[BOM], int]:
    query = db.query(BOM).options(joinedload(BOM.product), joinedload(BOM.items))
    if search:
        term = f"%{search.strip()}%"
        query = query.join(Product, BOM.product_id == Product.id).filter(
            (Product.name.ilike(term)) | (BOM.bom_code.ilike(term))
        )
    if product_id:
        query = query.filter(BOM.product_id == product_id)
    if is_active is not None:
        query = query.filter(BOM.is_active == is_active)

    total = query.count()
    items = query.order_by(BOM.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_bom(db: Session, bom_id: str) -> BOM | None:
    return (
        db.query(BOM)
        .options(joinedload(BOM.product), joinedload(BOM.items))
        .filter(BOM.id == bom_id)
        .first()
    )


def create_bom(db: Session, data: BOMCreate) -> BOM:
    code = data.bom_code.strip().upper()
    existing = db.query(BOM).filter(BOM.bom_code == code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"BOM with code '{code}' already exists",
        )

    product = db.query(Product).filter(Product.id == data.product_id).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Product '{data.product_id}' not found",
        )

    _validate_items(db, data.items)

    max_version = (
        db.query(func.max(BOM.version))
        .filter(BOM.product_id == data.product_id)
        .scalar()
    )
    next_version = (max_version or 0) + 1

    # Ensure only one active BOM per product at a time
    db.query(BOM).filter(
        BOM.product_id == data.product_id,
        BOM.is_active.is_(True),
    ).update({"is_active": False})

    bom = BOM(
        id=str(uuid4()),
        bom_code=code,
        product_id=data.product_id,
        batch_size=Decimal(str(data.batch_size)).quantize(Decimal("0.01")),
        batch_unit=data.batch_unit,
        expected_output=Decimal(str(data.expected_output)).quantize(Decimal("0.01")),
        output_unit=data.output_unit,
        version=next_version,
        is_active=True,
    )
    db.add(bom)
    db.flush()

    for item_data in data.items:
        db.add(
            BOMItem(
                id=str(uuid4()),
                bom_id=bom.id,
                material_type=item_data.material_type,
                material_id=item_data.material_id,
                quantity=Decimal(str(item_data.quantity)).quantize(Decimal("0.0001")),
                unit=item_data.unit,
            )
        )

    db.commit()
    return get_bom(db, bom.id)  # type: ignore[return-value]


def update_bom(db: Session, bom_id: str, data: BOMUpdate) -> BOM:
    bom = get_bom(db, bom_id)
    if not bom:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="BOM not found")

    if data.batch_size is not None:
        bom.batch_size = Decimal(str(data.batch_size)).quantize(Decimal("0.01"))
    if data.batch_unit is not None:
        bom.batch_unit = data.batch_unit
    if data.expected_output is not None:
        bom.expected_output = Decimal(str(data.expected_output)).quantize(Decimal("0.01"))
    if data.output_unit is not None:
        bom.output_unit = data.output_unit

    if data.items is not None:
        _validate_items(db, data.items)
        db.query(BOMItem).filter(BOMItem.bom_id == bom.id).delete()
        for item_data in data.items:
            db.add(
                BOMItem(
                    id=str(uuid4()),
                    bom_id=bom.id,
                    material_type=item_data.material_type,
                    material_id=item_data.material_id,
                    quantity=Decimal(str(item_data.quantity)).quantize(Decimal("0.0001")),
                    unit=item_data.unit,
                )
            )

    db.commit()
    return get_bom(db, bom.id)  # type: ignore[return-value]


def update_bom_status(db: Session, bom_id: str, is_active: bool) -> BOM:
    bom = get_bom(db, bom_id)
    if not bom:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="BOM not found")

    if is_active:
        db.query(BOM).filter(
            BOM.product_id == bom.product_id,
            BOM.id != bom.id,
            BOM.is_active.is_(True),
        ).update({"is_active": False})

    bom.is_active = is_active
    db.commit()
    return get_bom(db, bom.id)  # type: ignore[return-value]


def create_bom_version(db: Session, bom_id: str) -> BOM:
    existing = get_bom(db, bom_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="BOM not found")

    max_version = (
        db.query(func.max(BOM.version))
        .filter(BOM.product_id == existing.product_id)
        .scalar()
    )
    next_version = (max_version or existing.version) + 1

    base_code = existing.bom_code.split("-V")[0]
    new_code = f"{base_code}-V{next_version}"
    suffix = 1
    while db.query(BOM).filter(BOM.bom_code == new_code).first():
        suffix += 1
        new_code = f"{base_code}-V{next_version}-{suffix}"

    db.query(BOM).filter(
        BOM.product_id == existing.product_id,
        BOM.is_active.is_(True),
    ).update({"is_active": False})

    new_bom = BOM(
        id=str(uuid4()),
        bom_code=new_code,
        product_id=existing.product_id,
        batch_size=existing.batch_size,
        batch_unit=existing.batch_unit,
        expected_output=existing.expected_output,
        output_unit=existing.output_unit,
        version=next_version,
        is_active=True,
    )
    db.add(new_bom)
    db.flush()

    for item in existing.items:
        db.add(
            BOMItem(
                id=str(uuid4()),
                bom_id=new_bom.id,
                material_type=item.material_type,
                material_id=item.material_id,
                quantity=item.quantity,
                unit=item.unit,
            )
        )

    db.commit()
    return get_bom(db, new_bom.id)  # type: ignore[return-value]
