from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.packaging_material import PackagingMaterial
from app.models.purchase import Purchase, PurchaseItem
from app.models.raw_material import RawMaterial
from app.models.supplier import Supplier
from app.schemas.purchase import PurchaseCreate, PurchaseItemResponse, PurchaseResponse
from app.services import audit_service, stock_service


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _generate_purchase_number(db: Session, purchase_date: date) -> str:
    prefix = f"PO-{purchase_date.year}-"
    existing_max = (
        db.query(func.max(Purchase.purchase_number))
        .filter(Purchase.purchase_number.like(f"{prefix}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("-")[-1]) + 1
        except ValueError:
            seq = db.query(Purchase).count() + 1
    return f"{prefix}{seq:06d}"


def serialize_purchase(db: Session, purchase: Purchase) -> PurchaseResponse:
    rm_ids = [i.material_id for i in purchase.items if i.material_type == "RAW_MATERIAL"]
    pm_ids = [i.material_id for i in purchase.items if i.material_type == "PACKAGING"]
    rm_map = {
        r.id: (r.material_code, r.name)
        for r in (db.query(RawMaterial).filter(RawMaterial.id.in_(rm_ids)).all() if rm_ids else [])
    }
    pm_map = {
        p.id: (p.material_code, p.name)
        for p in (db.query(PackagingMaterial).filter(PackagingMaterial.id.in_(pm_ids)).all() if pm_ids else [])
    }

    items_out: list[PurchaseItemResponse] = []
    for item in purchase.items:
        code, name = (
            rm_map.get(item.material_id, ("", ""))
            if item.material_type == "RAW_MATERIAL"
            else pm_map.get(item.material_id, ("", ""))
        )
        items_out.append(
            PurchaseItemResponse(
                id=item.id,
                purchase_id=item.purchase_id,
                material_type=item.material_type,
                material_id=item.material_id,
                material_code=code,
                material_name=name,
                quantity=float(item.quantity),
                unit=item.unit,
                unit_price=float(item.unit_price),
                tax_rate=float(item.tax_rate),
                taxable_amount=float(item.taxable_amount),
                tax_amount=float(item.tax_amount),
                total_amount=float(item.total_amount),
                batch_number=item.batch_number,
                expiry_date=item.expiry_date,
            )
        )

    return PurchaseResponse(
        id=purchase.id,
        purchase_number=purchase.purchase_number,
        supplier_id=purchase.supplier_id,
        supplier_name=purchase.supplier.name if purchase.supplier else None,
        purchase_date=purchase.purchase_date,
        status=purchase.status,
        subtotal=float(purchase.subtotal),
        tax_amount=float(purchase.tax_amount),
        total_amount=float(purchase.total_amount),
        notes=purchase.notes,
        created_by=purchase.created_by,
        posted_at=purchase.posted_at,
        cancellation_reason=purchase.cancellation_reason,
        items=items_out,
        created_at=purchase.created_at,
        updated_at=purchase.updated_at,
    )


def get_purchases(
    db: Session,
    status_filter: str | None = None,
    supplier_id: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Purchase], int]:
    query = db.query(Purchase).options(
        joinedload(Purchase.supplier),
        joinedload(Purchase.items),
    )
    if status_filter:
        query = query.filter(Purchase.status == status_filter)
    if supplier_id:
        query = query.filter(Purchase.supplier_id == supplier_id)
    total = query.count()
    items = query.order_by(Purchase.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_purchase(db: Session, purchase_id: str) -> Purchase | None:
    return (
        db.query(Purchase)
        .options(joinedload(Purchase.supplier), joinedload(Purchase.items))
        .filter(Purchase.id == purchase_id)
        .first()
    )


def _post_purchase_atomic(
    db: Session,
    purchase: Purchase,
    user_id: str,
    ip_address: str | None = None,
) -> None:
    if purchase.status == "POSTED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Purchase is already posted")
    if purchase.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot post a cancelled purchase")

    for item in purchase.items:
        stock_service.record_stock_movement(
            db=db,
            item_type=item.material_type,
            item_id=item.material_id,
            movement_type="PURCHASE_RECEIPT",
            quantity=Decimal(str(item.quantity)),
            unit=item.unit,
            unit_cost=Decimal(str(item.unit_price)),
            source_type="PURCHASE",
            source_id=purchase.id,
            notes=f"{purchase.purchase_number} receipt",
            created_by=user_id,
            commit=False,
        )

    purchase.status = "POSTED"
    purchase.posted_by = user_id
    purchase.posted_at = datetime.now(timezone.utc)

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PURCHASE_POSTED",
        entity_type="PURCHASE",
        entity_id=purchase.id,
        new_values={
            "purchase_number": purchase.purchase_number,
            "total_amount": str(purchase.total_amount),
        },
        ip_address=ip_address,
        commit=False,
    )


def create_purchase(
    db: Session,
    payload: PurchaseCreate,
    user_id: str,
    ip_address: str | None = None,
) -> Purchase:
    supplier = db.query(Supplier).filter(Supplier.id == payload.supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    if not supplier.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Supplier is inactive")

    p_date = payload.purchase_date or date.today()
    p_num = _generate_purchase_number(db, p_date)

    subtotal = Decimal("0.00")
    tax_total = Decimal("0.00")
    built_items: list[PurchaseItem] = []

    for req in payload.items:
        if req.material_type == "RAW_MATERIAL":
            mat = db.query(RawMaterial).filter(RawMaterial.id == req.material_id).first()
        else:
            mat = db.query(PackagingMaterial).filter(PackagingMaterial.id == req.material_id).first()
        if not mat:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{req.material_type} '{req.material_id}' not found",
            )

        qty_dec = Decimal(str(req.quantity))
        price_dec = Decimal(str(req.unit_price))
        rate_dec = Decimal(str(req.tax_rate))
        taxable = _q2(qty_dec * price_dec)
        tax_amt = _q2(taxable * rate_dec / Decimal("100"))
        line_total = _q2(taxable + tax_amt)

        subtotal += taxable
        tax_total += tax_amt

        built_items.append(
            PurchaseItem(
                id=str(uuid4()),
                material_type=req.material_type,
                material_id=req.material_id,
                quantity=qty_dec,
                unit=req.unit,
                unit_price=price_dec,
                tax_rate=rate_dec,
                taxable_amount=taxable,
                tax_amount=tax_amt,
                total_amount=line_total,
                batch_number=req.batch_number,
                expiry_date=req.expiry_date,
            )
        )

    total_amount = _q2(subtotal + tax_total)

    try:
        purchase = Purchase(
            id=str(uuid4()),
            purchase_number=p_num,
            supplier_id=supplier.id,
            purchase_date=p_date,
            status="DRAFT",
            subtotal=subtotal,
            tax_amount=tax_total,
            total_amount=total_amount,
            notes=payload.notes,
            created_by=user_id,
        )
        db.add(purchase)
        db.flush()

        for item in built_items:
            item.purchase_id = purchase.id
            db.add(item)
            purchase.items.append(item)

        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="PURCHASE_CREATED",
            entity_type="PURCHASE",
            entity_id=purchase.id,
            new_values={"purchase_number": purchase.purchase_number, "total_amount": str(total_amount)},
            ip_address=ip_address,
            commit=False,
        )

        if payload.post_immediately:
            _post_purchase_atomic(db, purchase, user_id, ip_address)

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create purchase: {exc}")

    return get_purchase(db, purchase.id)  # type: ignore[return-value]


def post_purchase(
    db: Session,
    purchase_id: str,
    user_id: str,
    ip_address: str | None = None,
) -> Purchase:
    purchase = get_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found")

    try:
        _post_purchase_atomic(db, purchase, user_id, ip_address)
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to post purchase: {exc}")

    return get_purchase(db, purchase.id)  # type: ignore[return-value]


def cancel_purchase(
    db: Session,
    purchase_id: str,
    user_id: str,
    reason: str,
    ip_address: str | None = None,
) -> Purchase:
    purchase = get_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found")
    if purchase.status == "POSTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel a posted purchase directly because stock receipt is already in the ledger",
        )
    if purchase.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Purchase is already cancelled")

    purchase.status = "CANCELLED"
    purchase.cancelled_by = user_id
    purchase.cancelled_at = datetime.now(timezone.utc)
    purchase.cancellation_reason = reason

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PURCHASE_CANCELLED",
        entity_type="PURCHASE",
        entity_id=purchase.id,
        new_values={"status": "CANCELLED", "reason": reason},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_purchase(db, purchase.id)  # type: ignore[return-value]
