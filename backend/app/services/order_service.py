from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.customer import Customer
from app.models.invoice import Invoice
from app.models.product import Product
from app.models.sales_order import SalesOrder, SalesOrderItem
from app.schemas.sales_order import (
    SalesOrderCreate,
    SalesOrderItemResponse,
    SalesOrderResponse,
    SalesOrderUpdate,
)
from app.services import audit_service, company_service, product_service, stock_service, tax_service


def _generate_order_number(db: Session, order_date: date) -> str:
    prefix = f"SO-{order_date.year}-"
    existing_max = (
        db.query(func.max(SalesOrder.order_number))
        .filter(SalesOrder.order_number.like(f"{prefix}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("-")[-1]) + 1
        except ValueError:
            seq = db.query(SalesOrder).count() + 1
    return f"{prefix}{seq:06d}"


def serialize_order(db: Session, order: SalesOrder) -> SalesOrderResponse:
    active_invoice = (
        db.query(Invoice)
        .filter(Invoice.sales_order_id == order.id, Invoice.status == "POSTED")
        .first()
    )
    item_responses: list[SalesOrderItemResponse] = []
    for item in order.items:
        prod = item.product
        item_responses.append(
            SalesOrderItemResponse(
                id=item.id,
                sales_order_id=item.sales_order_id,
                product_id=item.product_id,
                product_code=prod.product_code if prod else None,
                product_name=prod.name if prod else None,
                pack_size=prod.pack_size if prod else None,
                hsn_code=prod.hsn_code if prod else None,
                quantity=float(item.quantity),
                unit_price=float(item.unit_price),
                discount=float(item.discount),
                taxable_value=float(item.taxable_value),
                gst_rate=float(item.gst_rate),
                cgst_amount=float(item.cgst_amount),
                sgst_amount=float(item.sgst_amount),
                igst_amount=float(item.igst_amount),
                line_total=float(item.line_total),
            )
        )

    return SalesOrderResponse(
        id=order.id,
        order_number=order.order_number,
        customer_id=order.customer_id,
        customer_name=order.customer.name if order.customer else None,
        customer_code=order.customer.customer_code if order.customer else None,
        customer_state=order.customer.state if order.customer else None,
        customer_gstin=order.customer.gstin if order.customer else None,
        salesman_id=order.salesman_id,
        salesman_name=order.salesman.name if order.salesman else None,
        order_date=order.order_date,
        status=order.status,
        notes=order.notes,
        subtotal=float(order.subtotal),
        discount_total=float(order.discount_total),
        taxable_value=float(order.taxable_value),
        cgst_amount=float(order.cgst_amount),
        sgst_amount=float(order.sgst_amount),
        igst_amount=float(order.igst_amount),
        grand_total=float(order.grand_total),
        submitted_at=order.submitted_at,
        approved_at=order.approved_at,
        approved_by=order.approved_by,
        rejected_at=order.rejected_at,
        rejected_by=order.rejected_by,
        rejection_reason=order.rejection_reason,
        invoice_id=active_invoice.id if active_invoice else None,
        invoice_number=active_invoice.invoice_number if active_invoice else None,
        items=item_responses,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


def get_orders(
    db: Session,
    salesman_id: str | None = None,
    customer_id: str | None = None,
    status_filter: str | None = None,
    statuses: list[str] | None = None,
    search: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[SalesOrder], int]:
    query = db.query(SalesOrder).options(
        joinedload(SalesOrder.customer),
        joinedload(SalesOrder.salesman),
        joinedload(SalesOrder.items).joinedload(SalesOrderItem.product),
    )
    if salesman_id:
        query = query.filter(SalesOrder.salesman_id == salesman_id)
    if customer_id:
        query = query.filter(SalesOrder.customer_id == customer_id)
    if status_filter:
        query = query.filter(SalesOrder.status == status_filter)
    if statuses:
        query = query.filter(SalesOrder.status.in_(statuses))
    if date_from:
        query = query.filter(SalesOrder.order_date >= date_from)
    if date_to:
        query = query.filter(SalesOrder.order_date <= date_to)
    if search:
        term = f"%{search.strip()}%"
        query = query.join(Customer, SalesOrder.customer_id == Customer.id).filter(
            (SalesOrder.order_number.ilike(term)) | (Customer.name.ilike(term))
        )

    total = query.count()
    items = query.order_by(SalesOrder.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_order(db: Session, order_id: str) -> SalesOrder | None:
    return (
        db.query(SalesOrder)
        .options(
            joinedload(SalesOrder.customer),
            joinedload(SalesOrder.salesman),
            joinedload(SalesOrder.items).joinedload(SalesOrderItem.product),
        )
        .filter(SalesOrder.id == order_id)
        .first()
    )


def _build_order_items_and_totals(
    db: Session,
    customer: Customer,
    raw_items: list,
    allow_price_override: bool,
    existing_prices_by_product: dict[str, Decimal] | None = None,
) -> tuple[list[SalesOrderItem], dict[str, Decimal]]:
    company = company_service.get_or_create_company_settings(db)

    subtotal = Decimal("0.00")
    discount_total = Decimal("0.00")
    taxable_total = Decimal("0.00")
    cgst_total = Decimal("0.00")
    sgst_total = Decimal("0.00")
    igst_total = Decimal("0.00")
    grand_total = Decimal("0.00")
    built_items: list[SalesOrderItem] = []

    for req_item in raw_items:
        product = db.query(Product).filter(Product.id == req_item.product_id).first()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{req_item.product_id}' not found",
            )
        if not product.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{product.name}' is inactive",
            )

        if allow_price_override and req_item.unit_price is not None:
            agreed_price = Decimal(str(req_item.unit_price)).quantize(Decimal("0.01"))
        elif existing_prices_by_product and product.id in existing_prices_by_product:
            agreed_price = existing_prices_by_product[product.id]
        else:
            active_price = product_service.get_active_price(db, product.id)
            agreed_price = (
                Decimal(str(active_price.price))
                if active_price
                else Decimal(str(product.selling_price))
            )

        try:
            tax = tax_service.calculate_line_tax(
                quantity=Decimal(str(req_item.quantity)),
                unit_price=agreed_price,
                discount=Decimal(str(req_item.discount)),
                gst_rate=Decimal(str(product.gst_rate)),
                company_state=company.company_state,
                customer_state=customer.state,
            )
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

        subtotal += tax.subtotal
        discount_total += tax.discount
        taxable_total += tax.taxable_value
        cgst_total += tax.cgst_amount
        sgst_total += tax.sgst_amount
        igst_total += tax.igst_amount
        grand_total += tax.line_total

        built_items.append(
            SalesOrderItem(
                id=str(uuid4()),
                product_id=product.id,
                quantity=Decimal(str(req_item.quantity)).quantize(Decimal("0.01")),
                unit_price=agreed_price,
                discount=tax.discount,
                taxable_value=tax.taxable_value,
                gst_rate=tax.gst_rate,
                cgst_amount=tax.cgst_amount,
                sgst_amount=tax.sgst_amount,
                igst_amount=tax.igst_amount,
                line_total=tax.line_total,
            )
        )

    totals = {
        "subtotal": subtotal,
        "discount_total": discount_total,
        "taxable_value": taxable_total,
        "cgst_amount": cgst_total,
        "sgst_amount": sgst_total,
        "igst_amount": igst_total,
        "grand_total": grand_total,
    }
    return built_items, totals


def create_order(
    db: Session,
    data: SalesOrderCreate,
    salesman_id: str,
    is_admin: bool = False,
    ip_address: str | None = None,
) -> SalesOrder:
    customer = db.query(Customer).filter(Customer.id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    if not customer.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Customer '{customer.name}' is inactive and cannot receive new orders",
        )

    order_dt = data.order_date or date.today()
    order_number = _generate_order_number(db, order_dt)

    # Salesmen cannot freely override prices; only Admin can pass unit_price override
    built_items, totals = _build_order_items_and_totals(
        db=db,
        customer=customer,
        raw_items=data.items,
        allow_price_override=is_admin,
    )

    now = datetime.now(timezone.utc)
    initial_status = "SUBMITTED" if data.submit else "DRAFT"

    order = SalesOrder(
        id=str(uuid4()),
        order_number=order_number,
        customer_id=customer.id,
        salesman_id=salesman_id,
        order_date=order_dt,
        status=initial_status,
        notes=data.notes,
        submitted_at=now if data.submit else None,
        **totals,
    )
    db.add(order)
    db.flush()

    for item in built_items:
        item.sales_order_id = order.id
        db.add(item)

    audit_service.log_action(
        db=db,
        user_id=salesman_id,
        action="ORDER_SUBMITTED" if data.submit else "ORDER_CREATED",
        entity_type="SALES_ORDER",
        entity_id=order.id,
        new_values={
            "order_number": order.order_number,
            "customer_id": order.customer_id,
            "status": order.status,
            "grand_total": str(order.grand_total),
        },
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_order(db, order.id)  # type: ignore[return-value]


def update_order(
    db: Session,
    order_id: str,
    data: SalesOrderUpdate,
    actor_id: str,
    is_admin: bool,
    ip_address: str | None = None,
) -> SalesOrder:
    order = get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")

    if is_admin:
        if order.status not in {"DRAFT", "SUBMITTED", "UNDER_REVIEW"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot edit order in status '{order.status}'",
            )
    else:
        if order.salesman_id != actor_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to edit this order")
        if order.status != "DRAFT":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Salesman can only edit orders in DRAFT status",
            )

    old_snapshot = {
        "grand_total": str(order.grand_total),
        "items": [
            {"product_id": i.product_id, "qty": str(i.quantity), "unit_price": str(i.unit_price)}
            for i in order.items
        ],
    }

    existing_prices = {i.product_id: Decimal(str(i.unit_price)) for i in order.items}
    built_items, totals = _build_order_items_and_totals(
        db=db,
        customer=order.customer,
        raw_items=data.items,
        allow_price_override=is_admin,
        existing_prices_by_product=existing_prices,
    )

    if data.notes is not None:
        order.notes = data.notes
    for k, v in totals.items():
        setattr(order, k, v)

    db.query(SalesOrderItem).filter(SalesOrderItem.sales_order_id == order.id).delete()
    for item in built_items:
        item.sales_order_id = order.id
        db.add(item)

    audit_service.log_action(
        db=db,
        user_id=actor_id,
        action="ORDER_EDITED",
        entity_type="SALES_ORDER",
        entity_id=order.id,
        old_values=old_snapshot,
        new_values={
            "grand_total": str(order.grand_total),
            "edit_reason": data.edit_reason,
            "items": [
                {"product_id": i.product_id, "qty": str(i.quantity), "unit_price": str(i.unit_price)}
                for i in built_items
            ],
        },
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_order(db, order.id)  # type: ignore[return-value]


def submit_order(
    db: Session,
    order_id: str,
    actor_id: str,
    is_admin: bool,
    ip_address: str | None = None,
) -> SalesOrder:
    order = get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")

    if not is_admin and order.salesman_id != actor_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to submit this order")
    if order.status != "DRAFT":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only DRAFT orders can be submitted (current: {order.status})",
        )

    order.status = "SUBMITTED"
    order.submitted_at = datetime.now(timezone.utc)
    audit_service.log_action(
        db=db,
        user_id=actor_id,
        action="ORDER_SUBMITTED",
        entity_type="SALES_ORDER",
        entity_id=order.id,
        old_values={"status": "DRAFT"},
        new_values={"status": "SUBMITTED"},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_order(db, order.id)  # type: ignore[return-value]


def approve_order(
    db: Session,
    order_id: str,
    admin_id: str,
    ip_address: str | None = None,
) -> SalesOrder:
    order = get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")

    if order.status not in {"SUBMITTED", "UNDER_REVIEW"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot approve order in status '{order.status}'",
        )

    stock_check = stock_service.check_order_stock(db, order)
    if not stock_check.all_sufficient:
        shortages = [
            f"{i.product_name}: Available {i.available:g}, Requested {i.requested:g}, Shortage {i.shortage:g}"
            for i in stock_check.items
            if not i.sufficient
        ]
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient finished-goods stock — {'; '.join(shortages)}",
        )

    old_status = order.status
    order.status = "APPROVED"
    order.approved_by = admin_id
    order.approved_at = datetime.now(timezone.utc)

    audit_service.log_action(
        db=db,
        user_id=admin_id,
        action="ORDER_APPROVED",
        entity_type="SALES_ORDER",
        entity_id=order.id,
        old_values={"status": old_status},
        new_values={"status": "APPROVED"},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_order(db, order.id)  # type: ignore[return-value]


def reject_order(
    db: Session,
    order_id: str,
    admin_id: str,
    reason: str,
    ip_address: str | None = None,
) -> SalesOrder:
    order = get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")

    if order.status not in {"SUBMITTED", "UNDER_REVIEW", "APPROVED"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reject order in status '{order.status}'",
        )

    old_status = order.status
    order.status = "REJECTED"
    order.rejected_by = admin_id
    order.rejected_at = datetime.now(timezone.utc)
    order.rejection_reason = reason

    audit_service.log_action(
        db=db,
        user_id=admin_id,
        action="ORDER_REJECTED",
        entity_type="SALES_ORDER",
        entity_id=order.id,
        old_values={"status": old_status},
        new_values={"status": "REJECTED", "rejection_reason": reason},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_order(db, order.id)  # type: ignore[return-value]


def get_customer_sales_summary(
    db: Session,
    customer_id: str,
    salesman_id: str | None = None,
) -> dict:
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    valid_statuses = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "INVOICED", "PARTIALLY_DISPATCHED", "DISPATCHED"]
    query = (
        db.query(SalesOrder)
        .options(
            joinedload(SalesOrder.customer),
            joinedload(SalesOrder.salesman),
            joinedload(SalesOrder.items).joinedload(SalesOrderItem.product),
        )
        .filter(SalesOrder.customer_id == customer_id, SalesOrder.status.in_(valid_statuses))
    )
    if salesman_id:
        query = query.filter(SalesOrder.salesman_id == salesman_id)

    orders = query.order_by(SalesOrder.order_date.desc(), SalesOrder.created_at.desc()).all()
    total_sales = sum((Decimal(str(o.grand_total)) for o in orders), Decimal("0.00"))
    last_order_date = orders[0].order_date if orders else None

    return {
        "customer_id": customer.id,
        "customer_code": customer.customer_code,
        "customer_name": customer.name,
        "customer_type": customer.type,
        "city": customer.city,
        "state": customer.state,
        "gstin": customer.gstin,
        "order_count": len(orders),
        "total_sales": float(total_sales),
        "last_order_date": last_order_date,
        "orders": [serialize_order(db, o) for o in orders],
    }
