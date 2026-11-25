from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.dispatch import Dispatch, DispatchItem
from app.models.invoice import Invoice, InvoiceItem
from app.models.product import Product
from app.models.sales_order import SalesOrder, SalesOrderItem
from app.schemas.dispatch import DispatchCreate, DispatchItemResponse, DispatchResponse
from app.services import audit_service, stock_service


def _generate_dispatch_number(db: Session, dispatch_date: date) -> str:
    prefix = f"DSP-{dispatch_date.year}-"
    existing_max = (
        db.query(func.max(Dispatch.dispatch_number))
        .filter(Dispatch.dispatch_number.like(f"{prefix}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("-")[-1]) + 1
        except ValueError:
            seq = db.query(Dispatch).count() + 1
    return f"{prefix}{seq:06d}"


def serialize_dispatch(dispatch: Dispatch) -> DispatchResponse:
    items_out = [
        DispatchItemResponse(
            id=item.id,
            dispatch_id=item.dispatch_id,
            product_id=item.product_id,
            product_code=item.product.product_code if item.product else None,
            product_name=item.product.name if item.product else None,
            quantity=float(item.quantity),
        )
        for item in dispatch.items
    ]
    return DispatchResponse(
        id=dispatch.id,
        dispatch_number=dispatch.dispatch_number,
        invoice_id=dispatch.invoice_id,
        invoice_number=dispatch.invoice.invoice_number if dispatch.invoice else None,
        customer_name=(
            dispatch.invoice.customer.name
            if dispatch.invoice and dispatch.invoice.customer
            else None
        ),
        dispatch_date=dispatch.dispatch_date,
        status=dispatch.status,
        notes=dispatch.notes,
        created_by=dispatch.created_by,
        posted_by=dispatch.posted_by,
        posted_at=dispatch.posted_at,
        created_at=dispatch.created_at,
        items=items_out,
    )


def get_dispatches(
    db: Session,
    invoice_id: str | None = None,
    status_filter: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Dispatch], int]:
    query = db.query(Dispatch).options(
        joinedload(Dispatch.invoice).joinedload(Invoice.customer),
        joinedload(Dispatch.items).joinedload(DispatchItem.product),
    )
    if invoice_id:
        query = query.filter(Dispatch.invoice_id == invoice_id)
    if status_filter:
        query = query.filter(Dispatch.status == status_filter)

    total = query.count()
    items = query.order_by(Dispatch.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_dispatch(db: Session, dispatch_id: str) -> Dispatch | None:
    return (
        db.query(Dispatch)
        .options(
            joinedload(Dispatch.invoice).joinedload(Invoice.customer),
            joinedload(Dispatch.items).joinedload(DispatchItem.product),
        )
        .filter(Dispatch.id == dispatch_id)
        .first()
    )


def _post_dispatch_atomic(
    db: Session,
    dispatch: Dispatch,
    invoice: Invoice,
    user_id: str,
    ip_address: str | None = None,
) -> None:
    if dispatch.status == "POSTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dispatch is already posted",
        )
    if invoice.status != "POSTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot dispatch against invoice with status '{invoice.status}'",
        )

    invoice_qty_by_product = {
        item.product_id: Decimal(str(item.quantity)) for item in invoice.items
    }

    for d_item in dispatch.items:
        if d_item.product_id not in invoice_qty_by_product:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Dispatch item does not belong to the source invoice",
            )
        already_dispatched = stock_service.get_dispatched_quantity_for_order(
            db, invoice.sales_order_id, d_item.product_id
        )
        remaining_invoice_qty = invoice_qty_by_product[d_item.product_id] - already_dispatched
        req_qty = Decimal(str(d_item.quantity))
        if req_qty > remaining_invoice_qty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Dispatch quantity ({req_qty:g}) exceeds remaining invoice quantity ({remaining_invoice_qty:g})",
            )

        on_hand = stock_service.get_finished_goods_on_hand(db, d_item.product_id)
        if on_hand < req_qty:
            shortage = req_qty - on_hand
            product = db.query(Product).filter(Product.id == d_item.product_id).first()
            pname = product.name if product else d_item.product_id
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"DISPATCH BLOCKED for {pname} — "
                    f"Available: {on_hand:g}, Requested: {req_qty:g}, Shortage: {shortage:g}"
                ),
            )

    # Create negative finished-goods stock movements atomically
    for d_item in dispatch.items:
        product = db.query(Product).filter(Product.id == d_item.product_id).first()
        unit = product.pack_size_unit if product and product.pack_size_unit in {"packet", "piece", "carton"} else "packet"
        stock_service.record_stock_movement(
            db=db,
            item_type="FINISHED_GOOD",
            item_id=d_item.product_id,
            movement_type="DISPATCH",
            quantity=-Decimal(str(d_item.quantity)),
            unit=unit,
            source_type="DISPATCH",
            source_id=dispatch.id,
            notes=f"Dispatch {dispatch.dispatch_number} for invoice {invoice.invoice_number}",
            created_by=user_id,
            commit=False,
        )

    dispatch.status = "POSTED"
    dispatch.posted_by = user_id
    dispatch.posted_at = datetime.now(timezone.utc)

    # Determine whether order is completely dispatched or partially dispatched
    order = (
        db.query(SalesOrder)
        .options(joinedload(SalesOrder.items))
        .filter(SalesOrder.id == invoice.sales_order_id)
        .first()
    )
    if order:
        all_dispatched = True
        for o_item in order.items:
            total_sent = stock_service.get_dispatched_quantity_for_order(
                db, order.id, o_item.product_id
            )
            if total_sent < Decimal(str(o_item.quantity)):
                all_dispatched = False
                break
        order.status = "DISPATCHED" if all_dispatched else "PARTIALLY_DISPATCHED"

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="DISPATCH_POSTED",
        entity_type="DISPATCH",
        entity_id=dispatch.id,
        new_values={
            "dispatch_number": dispatch.dispatch_number,
            "invoice_id": invoice.id,
            "items": [
                {"product_id": i.product_id, "quantity": str(i.quantity)}
                for i in dispatch.items
            ],
        },
        ip_address=ip_address,
        commit=False,
    )


def create_dispatch(
    db: Session,
    payload: DispatchCreate,
    user_id: str,
    ip_address: str | None = None,
) -> Dispatch:
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.customer), joinedload(Invoice.items))
        .filter(Invoice.id == payload.invoice_id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")
    if invoice.status != "POSTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invoice '{invoice.invoice_number}' is {invoice.status} and cannot be dispatched",
        )

    dispatch_dt = payload.dispatch_date or date.today()
    dispatch_num = _generate_dispatch_number(db, dispatch_dt)

    # Default to remaining undispatched quantities from the invoice if items not specified
    requested_items: list[tuple[str, Decimal]] = []
    if payload.items:
        for req in payload.items:
            requested_items.append((req.product_id, Decimal(str(req.quantity)).quantize(Decimal("0.01"))))
    else:
        for inv_item in invoice.items:
            sent = stock_service.get_dispatched_quantity_for_order(
                db, invoice.sales_order_id, inv_item.product_id
            )
            rem = Decimal(str(inv_item.quantity)) - sent
            if rem > Decimal("0.00"):
                requested_items.append((inv_item.product_id, rem))

    if not requested_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nothing remaining to dispatch on this invoice",
        )

    try:
        dispatch = Dispatch(
            id=str(uuid4()),
            dispatch_number=dispatch_num,
            invoice_id=invoice.id,
            dispatch_date=dispatch_dt,
            status="DRAFT",
            notes=payload.notes,
            created_by=user_id,
        )
        db.add(dispatch)
        db.flush()

        for prod_id, qty in requested_items:
            d_item = DispatchItem(
                id=str(uuid4()),
                dispatch_id=dispatch.id,
                product_id=prod_id,
                quantity=qty,
            )
            db.add(d_item)
            dispatch.items.append(d_item)

        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="DISPATCH_CREATED",
            entity_type="DISPATCH",
            entity_id=dispatch.id,
            new_values={"dispatch_number": dispatch.dispatch_number, "invoice_id": invoice.id},
            ip_address=ip_address,
            commit=False,
        )

        if payload.post_immediately:
            _post_dispatch_atomic(db, dispatch, invoice, user_id, ip_address)

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process dispatch: {exc}",
        )

    return get_dispatch(db, dispatch.id)  # type: ignore[return-value]


def post_dispatch(
    db: Session,
    dispatch_id: str,
    user_id: str,
    ip_address: str | None = None,
) -> Dispatch:
    dispatch = get_dispatch(db, dispatch_id)
    if not dispatch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dispatch not found")

    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.items))
        .filter(Invoice.id == dispatch.invoice_id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source invoice not found")

    try:
        _post_dispatch_atomic(db, dispatch, invoice, user_id, ip_address)
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to post dispatch: {exc}",
        )

    return get_dispatch(db, dispatch.id)  # type: ignore[return-value]
