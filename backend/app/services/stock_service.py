from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.dispatch import Dispatch, DispatchItem
from app.models.invoice import Invoice
from app.models.product import Product
from app.models.sales_order import SalesOrder, SalesOrderItem
from app.models.stock_movement import StockMovement
from app.schemas.stock import (
    FinishedGoodStockSummary,
    OrderStockCheckResponse,
    StockCheckItem,
    StockMovementCreate,
)


def get_finished_goods_on_hand(db: Session, product_id: str) -> Decimal:
    total = (
        db.query(func.coalesce(func.sum(StockMovement.quantity), 0))
        .filter(
            StockMovement.item_type == "FINISHED_GOOD",
            StockMovement.item_id == product_id,
        )
        .scalar()
    )
    return Decimal(str(total or 0))


def get_dispatched_quantity_for_order(db: Session, sales_order_id: str, product_id: str) -> Decimal:
    total = (
        db.query(func.coalesce(func.sum(DispatchItem.quantity), 0))
        .join(Dispatch, DispatchItem.dispatch_id == Dispatch.id)
        .join(Invoice, Dispatch.invoice_id == Invoice.id)
        .filter(
            Invoice.sales_order_id == sales_order_id,
            Invoice.status == "POSTED",
            Dispatch.status == "POSTED",
            DispatchItem.product_id == product_id,
        )
        .scalar()
    )
    return Decimal(str(total or 0))


def get_reserved_quantity(
    db: Session,
    product_id: str,
    exclude_order_id: str | None = None,
) -> Decimal:
    """
    Calculate reserved finished goods across APPROVED, INVOICED, and PARTIALLY_DISPATCHED
    orders minus any quantities already physically dispatched (which already reduced on_hand).
    """
    active_statuses = ["APPROVED", "INVOICED", "PARTIALLY_DISPATCHED"]
    query = (
        db.query(SalesOrderItem, SalesOrder.id)
        .join(SalesOrder, SalesOrderItem.sales_order_id == SalesOrder.id)
        .filter(
            SalesOrderItem.product_id == product_id,
            SalesOrder.status.in_(active_statuses),
        )
    )
    if exclude_order_id:
        query = query.filter(SalesOrder.id != exclude_order_id)

    reserved = Decimal("0.00")
    for item, order_id in query.all():
        dispatched = get_dispatched_quantity_for_order(db, order_id, product_id)
        remaining = Decimal(str(item.quantity)) - dispatched
        if remaining > Decimal("0.00"):
            reserved += remaining
    return reserved


def check_order_stock(db: Session, order: SalesOrder) -> OrderStockCheckResponse:
    check_items: list[StockCheckItem] = []
    all_sufficient = True

    for item in order.items:
        product = item.product or db.query(Product).filter(Product.id == item.product_id).first()
        on_hand = get_finished_goods_on_hand(db, item.product_id)
        reserved_others = get_reserved_quantity(db, item.product_id, exclude_order_id=order.id)
        available = max(Decimal("0.00"), on_hand - reserved_others)
        requested = Decimal(str(item.quantity))
        shortage = max(Decimal("0.00"), requested - available)
        sufficient = available >= requested
        if not sufficient:
            all_sufficient = False

        check_items.append(
            StockCheckItem(
                product_id=item.product_id,
                product_code=product.product_code if product else "",
                product_name=product.name if product else "",
                on_hand=float(on_hand),
                reserved_by_others=float(reserved_others),
                available=float(available),
                requested=float(requested),
                shortage=float(shortage),
                sufficient=sufficient,
            )
        )

    return OrderStockCheckResponse(
        order_id=order.id,
        order_number=order.order_number,
        all_sufficient=all_sufficient,
        items=check_items,
    )


def get_finished_goods_summary(db: Session) -> list[FinishedGoodStockSummary]:
    products = db.query(Product).filter(Product.is_active.is_(True)).order_by(Product.name.asc()).all()
    summaries: list[FinishedGoodStockSummary] = []
    for p in products:
        on_hand = get_finished_goods_on_hand(db, p.id)
        reserved = get_reserved_quantity(db, p.id)
        available = max(Decimal("0.00"), on_hand - reserved)
        summaries.append(
            FinishedGoodStockSummary(
                product_id=p.id,
                product_code=p.product_code,
                product_name=p.name,
                pack_size=p.pack_size,
                on_hand=float(on_hand),
                reserved=float(reserved),
                available=float(available),
            )
        )
    return summaries


def record_stock_movement(
    db: Session,
    item_type: str,
    item_id: str,
    movement_type: str,
    quantity: Decimal,
    unit: str,
    source_type: str | None = None,
    source_id: str | None = None,
    notes: str | None = None,
    created_by: str | None = None,
    commit: bool = False,
) -> StockMovement:
    movement = StockMovement(
        id=str(uuid4()),
        item_type=item_type,
        item_id=item_id,
        movement_type=movement_type,
        quantity=Decimal(str(quantity)),
        unit=unit,
        source_type=source_type,
        source_id=source_id,
        notes=notes,
        created_by=created_by,
    )
    db.add(movement)
    if commit:
        db.commit()
        db.refresh(movement)
    else:
        db.flush()
    return movement


def create_manual_stock_movement(
    db: Session,
    payload: StockMovementCreate,
    user_id: str | None,
) -> StockMovement:
    return record_stock_movement(
        db=db,
        item_type=payload.item_type,
        item_id=payload.item_id,
        movement_type=payload.movement_type,
        quantity=Decimal(str(payload.quantity)),
        unit=payload.unit,
        source_type=payload.source_type,
        source_id=payload.source_id,
        notes=payload.notes,
        created_by=user_id,
        commit=True,
    )


def get_stock_movements(
    db: Session,
    item_id: str | None = None,
    item_type: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> tuple[list[StockMovement], int]:
    query = db.query(StockMovement)
    if item_id:
        query = query.filter(StockMovement.item_id == item_id)
    if item_type:
        query = query.filter(StockMovement.item_type == item_type)
    total = query.count()
    items = query.order_by(StockMovement.created_at.desc()).offset(skip).limit(limit).all()
    return items, total
