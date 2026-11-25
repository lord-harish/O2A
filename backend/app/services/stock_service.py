from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.dispatch import Dispatch, DispatchItem
from app.models.invoice import Invoice
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product
from app.models.raw_material import RawMaterial
from app.models.sales_order import SalesOrder, SalesOrderItem
from app.models.stock_balance import StockBalance
from app.models.stock_movement import StockMovement
from app.schemas.stock import (
    FinishedGoodStockSummary,
    InventoryBalanceResponse,
    OrderStockCheckResponse,
    StockCheckItem,
    StockLedgerRowResponse,
    StockMovementCreate,
    StockReconciliationItem,
    StockReportRow,
)
from app.services import unit_service


def _resolve_item_meta(db: Session, item_type: str, item_id: str) -> tuple[str, str, str, Decimal, str | None]:
    """Returns (code, name, base_unit, reorder_level, category)."""
    if item_type == "RAW_MATERIAL":
        rm = db.query(RawMaterial).filter(RawMaterial.id == item_id).first()
        if rm:
            return rm.material_code, rm.name, rm.base_unit, Decimal(str(rm.reorder_level)), rm.category
    elif item_type == "PACKAGING":
        pm = db.query(PackagingMaterial).filter(PackagingMaterial.id == item_id).first()
        if pm:
            return pm.material_code, pm.name, pm.base_unit, Decimal(str(pm.reorder_level)), "Packaging"
    elif item_type == "FINISHED_GOOD":
        prod = db.query(Product).filter(Product.id == item_id).first()
        if prod:
            unit = prod.pack_size_unit if prod.pack_size_unit in {"packet", "piece", "carton"} else "packet"
            return prod.product_code, prod.name, unit, Decimal("0"), prod.category
    return "", item_id, "piece", Decimal("0"), None


def _display_qty_and_cost(qty_base: Decimal, cost_base: Decimal, base_unit: str) -> tuple[float, str, float]:
    """Converts g -> kg and ml -> L for readable UI display when appropriate."""
    if base_unit == "g":
        return (
            float((qty_base / Decimal("1000")).quantize(Decimal("0.0001"))),
            "kg",
            float((cost_base * Decimal("1000")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        )
    if base_unit == "ml":
        return (
            float((qty_base / Decimal("1000")).quantize(Decimal("0.0001"))),
            "L",
            float((cost_base * Decimal("1000")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        )
    return (
        float(qty_base.quantize(Decimal("0.0001"))),
        base_unit,
        float(cost_base.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
    )


def get_current_stock(db: Session, item_type: str, item_id: str) -> Decimal:
    total = (
        db.query(func.coalesce(func.sum(StockMovement.quantity), 0))
        .filter(
            StockMovement.item_type == item_type,
            StockMovement.item_id == item_id,
        )
        .scalar()
    )
    return Decimal(str(total or 0))


def get_stock_at_date(db: Session, item_type: str, item_id: str, as_of_date: date) -> Decimal:
    end_dt = datetime.combine(as_of_date, datetime.max.time(), tzinfo=timezone.utc)
    total = (
        db.query(func.coalesce(func.sum(StockMovement.quantity), 0))
        .filter(
            StockMovement.item_type == item_type,
            StockMovement.item_id == item_id,
            StockMovement.created_at <= end_dt,
        )
        .scalar()
    )
    return Decimal(str(total or 0))


def get_weighted_avg_cost(db: Session, item_type: str, item_id: str) -> Decimal:
    bal = (
        db.query(StockBalance)
        .filter(StockBalance.item_type == item_type, StockBalance.item_id == item_id)
        .first()
    )
    if bal and Decimal(str(bal.weighted_avg_cost)) > Decimal("0"):
        return Decimal(str(bal.weighted_avg_cost))
    # Fallback: derive from positive costed movements if balance row wasn't created yet
    pos_rows = (
        db.query(StockMovement)
        .filter(
            StockMovement.item_type == item_type,
            StockMovement.item_id == item_id,
            StockMovement.quantity > 0,
            StockMovement.unit_cost > 0,
        )
        .all()
    )
    if not pos_rows:
        return Decimal("0.0000")
    total_qty = sum((Decimal(str(r.quantity)) for r in pos_rows), Decimal("0"))
    total_val = sum((Decimal(str(r.quantity)) * Decimal(str(r.unit_cost)) for r in pos_rows), Decimal("0"))
    if total_qty <= Decimal("0"):
        return Decimal("0.0000")
    return (total_val / total_qty).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def get_finished_goods_on_hand(db: Session, product_id: str) -> Decimal:
    return get_current_stock(db, "FINISHED_GOOD", product_id)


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
    unit_cost: Decimal | None = None,
    source_type: str | None = None,
    source_id: str | None = None,
    notes: str | None = None,
    created_by: str | None = None,
    commit: bool = False,
) -> StockMovement:
    _, _, base_unit, _, _ = _resolve_item_meta(db, item_type, item_id)

    qty_dec = Decimal(str(quantity))
    if unit != base_unit:
        qty_base = unit_service.convert_decimal(qty_dec, unit, base_unit)
    else:
        qty_base = qty_dec

    bal = (
        db.query(StockBalance)
        .filter(StockBalance.item_type == item_type, StockBalance.item_id == item_id)
        .first()
    )
    old_qty = Decimal(str(bal.current_quantity)) if bal else get_current_stock(db, item_type, item_id)
    old_wac = Decimal(str(bal.weighted_avg_cost)) if bal else get_weighted_avg_cost(db, item_type, item_id)

    if unit_cost is not None:
        eff_unit_cost = (
            unit_service.convert_unit_cost(Decimal(str(unit_cost)), unit, base_unit)
            if unit != base_unit
            else Decimal(str(unit_cost))
        )
    else:
        eff_unit_cost = old_wac

    eff_unit_cost = eff_unit_cost.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    total_cost = (abs(qty_base) * eff_unit_cost).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    new_qty = old_qty + qty_base
    if qty_base > Decimal("0") and eff_unit_cost > Decimal("0") and new_qty > Decimal("0"):
        prev_val = max(Decimal("0"), old_qty) * old_wac
        added_val = qty_base * eff_unit_cost
        new_wac = ((prev_val + added_val) / new_qty).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    else:
        new_wac = old_wac

    if bal is None:
        bal = StockBalance(
            id=str(uuid4()),
            item_type=item_type,
            item_id=item_id,
            current_quantity=new_qty,
            weighted_avg_cost=new_wac,
            unit=base_unit,
        )
        db.add(bal)
    else:
        bal.current_quantity = new_qty
        bal.weighted_avg_cost = new_wac
        bal.unit = base_unit

    movement = StockMovement(
        id=str(uuid4()),
        item_type=item_type,
        item_id=item_id,
        movement_type=movement_type,
        quantity=qty_base.quantize(Decimal("0.0001")),
        unit=base_unit,
        unit_cost=eff_unit_cost,
        total_cost=total_cost,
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
        unit_cost=Decimal(str(payload.unit_cost)) if payload.unit_cost > 0 else None,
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


def get_all_inventory_balances(
    db: Session,
    item_type: str | None = None,
) -> list[InventoryBalanceResponse]:
    results: list[InventoryBalanceResponse] = []

    if item_type in (None, "RAW_MATERIAL"):
        for rm in db.query(RawMaterial).filter(RawMaterial.is_active.is_(True)).order_by(RawMaterial.name.asc()).all():
            qty = get_current_stock(db, "RAW_MATERIAL", rm.id)
            wac = get_weighted_avg_cost(db, "RAW_MATERIAL", rm.id)
            disp_qty, disp_unit, disp_cost = _display_qty_and_cost(qty, wac, rm.base_unit)
            results.append(
                InventoryBalanceResponse(
                    item_type="RAW_MATERIAL",
                    item_id=rm.id,
                    item_code=rm.material_code,
                    item_name=rm.name,
                    category=rm.category,
                    base_unit=rm.base_unit,
                    current_quantity=float(qty),
                    display_quantity=disp_qty,
                    display_unit=disp_unit,
                    weighted_avg_cost=float(wac),
                    display_unit_cost=disp_cost,
                    reorder_level=float(rm.reorder_level),
                    is_low_stock=qty <= Decimal(str(rm.reorder_level)),
                )
            )

    if item_type in (None, "PACKAGING"):
        for pm in db.query(PackagingMaterial).filter(PackagingMaterial.is_active.is_(True)).order_by(PackagingMaterial.name.asc()).all():
            qty = get_current_stock(db, "PACKAGING", pm.id)
            wac = get_weighted_avg_cost(db, "PACKAGING", pm.id)
            disp_qty, disp_unit, disp_cost = _display_qty_and_cost(qty, wac, pm.base_unit)
            results.append(
                InventoryBalanceResponse(
                    item_type="PACKAGING",
                    item_id=pm.id,
                    item_code=pm.material_code,
                    item_name=pm.name,
                    category="Packaging",
                    base_unit=pm.base_unit,
                    current_quantity=float(qty),
                    display_quantity=disp_qty,
                    display_unit=disp_unit,
                    weighted_avg_cost=float(wac),
                    display_unit_cost=disp_cost,
                    reorder_level=float(pm.reorder_level),
                    is_low_stock=qty <= Decimal(str(pm.reorder_level)),
                )
            )

    if item_type in (None, "FINISHED_GOOD"):
        for prod in db.query(Product).filter(Product.is_active.is_(True)).order_by(Product.name.asc()).all():
            unit = prod.pack_size_unit if prod.pack_size_unit in {"packet", "piece", "carton"} else "packet"
            qty = get_current_stock(db, "FINISHED_GOOD", prod.id)
            wac = get_weighted_avg_cost(db, "FINISHED_GOOD", prod.id)
            results.append(
                InventoryBalanceResponse(
                    item_type="FINISHED_GOOD",
                    item_id=prod.id,
                    item_code=prod.product_code,
                    item_name=f"{prod.name} {prod.pack_size or ''}".strip(),
                    category=prod.category,
                    base_unit=unit,
                    current_quantity=float(qty),
                    display_quantity=float(qty),
                    display_unit=unit,
                    weighted_avg_cost=float(wac),
                    display_unit_cost=float(wac.quantize(Decimal("0.01"))),
                    reorder_level=0.0,
                    is_low_stock=False,
                )
            )

    return results


def get_ledger(
    db: Session,
    item_id: str | None = None,
    item_type: str | None = None,
    movement_type: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[StockLedgerRowResponse]:
    query = db.query(StockMovement).options(joinedload(StockMovement.creator))
    if item_id:
        query = query.filter(StockMovement.item_id == item_id)
    if item_type:
        query = query.filter(StockMovement.item_type == item_type)
    if movement_type:
        query = query.filter(StockMovement.movement_type == movement_type)
    if date_from:
        query = query.filter(StockMovement.created_at >= datetime.combine(date_from, datetime.min.time(), tzinfo=timezone.utc))
    if date_to:
        query = query.filter(StockMovement.created_at <= datetime.combine(date_to, datetime.max.time(), tzinfo=timezone.utc))

    movements = query.order_by(StockMovement.created_at.asc()).all()
    running: dict[tuple[str, str], Decimal] = {}
    meta_cache: dict[tuple[str, str], tuple[str, str, str]] = {}
    rows: list[StockLedgerRowResponse] = []

    for m in movements:
        key = (m.item_type, m.item_id)
        if key not in meta_cache:
            code, name, base_u, _, _ = _resolve_item_meta(db, m.item_type, m.item_id)
            meta_cache[key] = (code, name, base_u)
        code, name, _ = meta_cache[key]

        qty = Decimal(str(m.quantity))
        running[key] = running.get(key, Decimal("0")) + qty

        qty_in = qty if qty > 0 else Decimal("0")
        qty_out = abs(qty) if qty < 0 else Decimal("0")
        disp_in, disp_unit, disp_cost = _display_qty_and_cost(qty_in, Decimal(str(m.unit_cost)), m.unit)
        disp_out, _, _ = _display_qty_and_cost(qty_out, Decimal(str(m.unit_cost)), m.unit)
        disp_bal, _, _ = _display_qty_and_cost(running[key], Decimal(str(m.unit_cost)), m.unit)

        ref = m.notes or f"{m.source_type or m.movement_type}"
        rows.append(
            StockLedgerRowResponse(
                id=m.id,
                date=m.created_at,
                item_type=m.item_type,
                item_id=m.item_id,
                item_code=code,
                item_name=name,
                movement_type=m.movement_type,
                reference=ref,
                qty_in=disp_in,
                qty_out=disp_out,
                running_balance=disp_bal,
                unit=disp_unit,
                unit_cost=disp_cost,
                total_cost=float(m.total_cost),
                user_name=m.creator.name if m.creator else "System",
                notes=m.notes,
            )
        )

    rows.reverse()
    return rows


def reconcile_stock(db: Session) -> list[StockReconciliationItem]:
    balances = get_all_inventory_balances(db)
    items: list[StockReconciliationItem] = []

    for b in balances:
        ledger_bal = get_current_stock(db, b.item_type, b.item_id)
        sb = (
            db.query(StockBalance)
            .filter(StockBalance.item_type == b.item_type, StockBalance.item_id == b.item_id)
            .first()
        )
        cached_bal = Decimal(str(sb.current_quantity)) if sb else ledger_bal
        diff = cached_bal - ledger_bal
        items.append(
            StockReconciliationItem(
                item_type=b.item_type,
                item_id=b.item_id,
                item_code=b.item_code,
                item_name=b.item_name,
                unit=b.display_unit,
                ledger_balance=b.display_quantity,
                cached_balance=_display_qty_and_cost(cached_bal, Decimal("0"), b.base_unit)[0],
                difference=_display_qty_and_cost(diff, Decimal("0"), b.base_unit)[0],
                status="OK" if diff == Decimal("0") else "MISMATCH",
            )
        )
    return items


def get_stock_report(
    db: Session,
    item_type: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[StockReportRow]:
    balances = get_all_inventory_balances(db, item_type=item_type)
    rows: list[StockReportRow] = []

    for b in balances:
        q = db.query(StockMovement).filter(
            StockMovement.item_type == b.item_type,
            StockMovement.item_id == b.item_id,
        )
        if date_from:
            q = q.filter(StockMovement.created_at >= datetime.combine(date_from, datetime.min.time(), tzinfo=timezone.utc))
        if date_to:
            q = q.filter(StockMovement.created_at <= datetime.combine(date_to, datetime.max.time(), tzinfo=timezone.utc))

        opening = Decimal("0")
        receipts = Decimal("0")
        prod_issues = Decimal("0")
        wastage = Decimal("0")
        sales = Decimal("0")
        adjustments = Decimal("0")

        for m in q.all():
            qty = Decimal(str(m.quantity))
            if m.movement_type in {"OPENING_STOCK", "OPENING_BALANCE"}:
                opening += qty
            elif m.movement_type in {"PURCHASE_RECEIPT", "PRODUCTION_OUTPUT", "RETURN_IN", "PRODUCTION_RETURN"}:
                receipts += qty
            elif m.movement_type == "PRODUCTION_ISSUE":
                prod_issues += abs(qty)
            elif m.movement_type == "PRODUCTION_WASTAGE":
                wastage += abs(qty)
            elif m.movement_type in {"DISPATCH", "SALES_DISPATCH"}:
                sales += abs(qty)
            else:
                adjustments += qty

        closing = opening + receipts - prod_issues - wastage - sales + adjustments
        to_disp = lambda v: _display_qty_and_cost(v, Decimal("0"), b.base_unit)[0]
        rows.append(
            StockReportRow(
                item_type=b.item_type,
                item_id=b.item_id,
                item_code=b.item_code,
                item_name=b.item_name,
                unit=b.display_unit,
                opening=to_disp(opening),
                receipts=to_disp(receipts),
                production_issues=to_disp(prod_issues),
                wastage=to_disp(wastage),
                sales=to_disp(sales),
                adjustments=to_disp(adjustments),
                closing=to_disp(closing),
            )
        )
    return rows
