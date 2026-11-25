from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.customer import Customer
from app.models.invoice import Invoice
from app.models.payment import Payment, PaymentAllocation
from app.schemas.payment import (
    PaymentAllocationInput,
    PaymentAllocationResponse,
    PaymentCreate,
    PaymentResponse,
)
from app.services import audit_service, receivable_service


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _generate_payment_number(db: Session, p_date: date) -> str:
    prefix = f"PAY-{p_date.year}-"
    existing_max = (
        db.query(func.max(Payment.payment_number))
        .filter(Payment.payment_number.like(f"{prefix}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("-")[-1]) + 1
        except ValueError:
            seq = db.query(Payment).count() + 1
    return f"{prefix}{seq:06d}"


def serialize_payment(payment: Payment) -> PaymentResponse:
    alloc_total = sum((_q2(Decimal(str(a.allocated_amount))) for a in payment.allocations), Decimal("0.00"))
    pay_amt = _q2(Decimal(str(payment.amount)))
    unallocated = max(Decimal("0.00"), _q2(pay_amt - alloc_total))

    allocs_out = [
        PaymentAllocationResponse(
            id=a.id,
            payment_id=a.payment_id,
            invoice_id=a.invoice_id,
            invoice_number=a.invoice.invoice_number if a.invoice else None,
            invoice_date=a.invoice.invoice_date if a.invoice else None,
            invoice_total=float(a.invoice.grand_total) if a.invoice else 0.0,
            allocated_amount=float(_q2(Decimal(str(a.allocated_amount)))),
            allocated_at=a.allocated_at,
        )
        for a in payment.allocations
    ]

    return PaymentResponse(
        id=payment.id,
        payment_number=payment.payment_number,
        customer_id=payment.customer_id,
        customer_code=payment.customer.customer_code if payment.customer else None,
        customer_name=payment.customer.name if payment.customer else None,
        payment_date=payment.payment_date,
        amount=float(pay_amt),
        allocated_amount=float(alloc_total),
        unallocated_amount=float(unallocated),
        payment_method=payment.payment_method,
        reference_number=payment.reference_number,
        bank_cash_account=payment.bank_cash_account,
        notes=payment.notes,
        status=payment.status,
        reversal_of_id=payment.reversal_of_id,
        posted_at=payment.posted_at,
        cancellation_reason=payment.cancellation_reason,
        cancelled_at=payment.cancelled_at,
        created_by=payment.created_by,
        allocations=allocs_out,
        created_at=payment.created_at,
        updated_at=payment.updated_at,
    )


def get_payment(db: Session, payment_id: str) -> Payment | None:
    return (
        db.query(Payment)
        .options(
            joinedload(Payment.customer),
            joinedload(Payment.allocations).joinedload(PaymentAllocation.invoice),
        )
        .filter(Payment.id == payment_id)
        .first()
    )


def get_payments(
    db: Session,
    customer_id: str | None = None,
    status_filter: str | None = None,
    payment_method: str | None = None,
    unallocated_only: bool = False,
    date_from: date | None = None,
    date_to: date | None = None,
    skip: int = 0,
    limit: int = 50,
) -> tuple[list[Payment], int]:
    query = db.query(Payment).options(
        joinedload(Payment.customer),
        joinedload(Payment.allocations).joinedload(PaymentAllocation.invoice),
    )
    if customer_id:
        query = query.filter(Payment.customer_id == customer_id)
    if status_filter:
        query = query.filter(Payment.status == status_filter)
    if payment_method:
        query = query.filter(Payment.payment_method == payment_method)
    if date_from:
        query = query.filter(Payment.payment_date >= date_from)
    if date_to:
        query = query.filter(Payment.payment_date <= date_to)

    all_rows = query.order_by(Payment.payment_date.desc(), Payment.created_at.desc()).all()
    if unallocated_only:
        filtered = []
        for p in all_rows:
            if p.status != "POSTED":
                continue
            alloc = sum((_q2(Decimal(str(a.allocated_amount))) for a in p.allocations), Decimal("0.00"))
            if _q2(Decimal(str(p.amount))) > alloc:
                filtered.append(p)
        all_rows = filtered

    total = len(all_rows)
    return all_rows[skip : skip + limit], total


def _validate_allocations(
    db: Session,
    customer_id: str,
    max_allocatable: Decimal,
    allocations: list[PaymentAllocationInput],
) -> list[tuple[Invoice, Decimal]]:
    if not allocations:
        return []

    grouped: dict[str, Decimal] = {}
    for item in allocations:
        amt = _q2(Decimal(str(item.allocated_amount)))
        if amt <= Decimal("0.00"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Allocation amount must be positive",
            )
        grouped[item.invoice_id] = grouped.get(item.invoice_id, Decimal("0.00")) + amt

    total_requested = _q2(sum(grouped.values(), Decimal("0.00")))
    if total_requested > max_allocatable:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Total allocated ({total_requested}) exceeds available payment amount ({max_allocatable})",
        )

    invoices = db.query(Invoice).filter(Invoice.id.in_(list(grouped.keys()))).all()
    inv_map = {inv.id: inv for inv in invoices}
    fin_map = receivable_service.get_invoices_financials_map(db, invoices)

    validated: list[tuple[Invoice, Decimal]] = []
    for inv_id, alloc_amt in grouped.items():
        inv = inv_map.get(inv_id)
        if not inv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Invoice '{inv_id}' not found",
            )
        if inv.customer_id != customer_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invoice '{inv.invoice_number}' does not belong to this customer",
            )
        if inv.status == "CANCELLED":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot allocate payment to cancelled invoice '{inv.invoice_number}'",
            )
        outstanding = fin_map[inv.id]["outstanding_amount"]
        if alloc_amt > outstanding:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Allocated amount ({alloc_amt}) exceeds outstanding balance ({outstanding}) on invoice '{inv.invoice_number}'",
            )
        validated.append((inv, alloc_amt))
    return validated


def create_payment(
    db: Session,
    payload: PaymentCreate,
    user_id: str,
    ip_address: str | None = None,
) -> Payment:
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    p_date = payload.payment_date or date.today()
    pay_amt = _q2(Decimal(str(payload.amount)))
    validated = _validate_allocations(db, customer.id, pay_amt, payload.allocations)

    payment = Payment(
        id=str(uuid4()),
        payment_number=_generate_payment_number(db, p_date),
        customer_id=customer.id,
        payment_date=p_date,
        amount=pay_amt,
        payment_method=payload.payment_method,
        reference_number=payload.reference_number,
        bank_cash_account=payload.bank_cash_account,
        notes=payload.notes,
        status="DRAFT",
        created_by=user_id,
    )
    db.add(payment)
    db.flush()

    for inv, alloc_amt in validated:
        db.add(
            PaymentAllocation(
                id=str(uuid4()),
                payment_id=payment.id,
                invoice_id=inv.id,
                allocated_amount=alloc_amt,
            )
        )
    db.flush()

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PAYMENT_CREATED",
        entity_type="PAYMENT",
        entity_id=payment.id,
        new_values={"payment_number": payment.payment_number, "amount": str(pay_amt), "customer_id": customer.id},
        ip_address=ip_address,
        commit=False,
    )

    if payload.post_immediately:
        payment.status = "POSTED"
        payment.posted_at = datetime.now(timezone.utc)
        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="PAYMENT_POSTED",
            entity_type="PAYMENT",
            entity_id=payment.id,
            new_values={"payment_number": payment.payment_number, "amount": str(pay_amt)},
            ip_address=ip_address,
            commit=False,
        )
        if validated:
            audit_service.log_action(
                db=db,
                user_id=user_id,
                action="PAYMENT_ALLOCATED",
                entity_type="PAYMENT",
                entity_id=payment.id,
                new_values={
                    "allocations": [{"invoice_id": inv.id, "amount": str(amt)} for inv, amt in validated]
                },
                ip_address=ip_address,
                commit=False,
            )

    db.commit()
    return get_payment(db, payment.id)  # type: ignore[return-value]


def post_payment(
    db: Session,
    payment_id: str,
    user_id: str,
    ip_address: str | None = None,
) -> Payment:
    payment = get_payment(db, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if payment.status != "DRAFT":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot post payment in status '{payment.status}'",
        )

    alloc_inputs = [
        PaymentAllocationInput(invoice_id=a.invoice_id, allocated_amount=float(a.allocated_amount))
        for a in payment.allocations
    ]
    _validate_allocations(db, payment.customer_id, _q2(Decimal(str(payment.amount))), alloc_inputs)

    payment.status = "POSTED"
    payment.posted_at = datetime.now(timezone.utc)

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PAYMENT_POSTED",
        entity_type="PAYMENT",
        entity_id=payment.id,
        new_values={"payment_number": payment.payment_number, "amount": str(payment.amount)},
        ip_address=ip_address,
        commit=False,
    )
    if payment.allocations:
        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="PAYMENT_ALLOCATED",
            entity_type="PAYMENT",
            entity_id=payment.id,
            new_values={
                "allocations": [
                    {"invoice_id": a.invoice_id, "amount": str(a.allocated_amount)}
                    for a in payment.allocations
                ]
            },
            ip_address=ip_address,
            commit=False,
        )
    db.commit()
    return get_payment(db, payment.id)  # type: ignore[return-value]


def allocate_payment(
    db: Session,
    payment_id: str,
    allocations: list[PaymentAllocationInput],
    user_id: str,
    ip_address: str | None = None,
) -> Payment:
    payment = get_payment(db, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if payment.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot allocate a cancelled payment")

    already_allocated = sum((_q2(Decimal(str(a.allocated_amount))) for a in payment.allocations), Decimal("0.00"))
    remaining_available = _q2(Decimal(str(payment.amount)) - already_allocated)

    validated = _validate_allocations(db, payment.customer_id, remaining_available, allocations)
    existing_by_inv = {a.invoice_id: a for a in payment.allocations}

    for inv, amt in validated:
        if inv.id in existing_by_inv:
            existing_by_inv[inv.id].allocated_amount = _q2(
                Decimal(str(existing_by_inv[inv.id].allocated_amount)) + amt
            )
        else:
            db.add(
                PaymentAllocation(
                    id=str(uuid4()),
                    payment_id=payment.id,
                    invoice_id=inv.id,
                    allocated_amount=amt,
                )
            )
    db.flush()

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PAYMENT_ALLOCATED",
        entity_type="PAYMENT",
        entity_id=payment.id,
        new_values={
            "payment_number": payment.payment_number,
            "allocations": [{"invoice_id": inv.id, "amount": str(amt)} for inv, amt in validated],
        },
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_payment(db, payment.id)  # type: ignore[return-value]


def cancel_payment(
    db: Session,
    payment_id: str,
    user_id: str,
    reason: str,
    ip_address: str | None = None,
) -> Payment:
    payment = get_payment(db, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if payment.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Payment is already cancelled")

    old_status = payment.status
    payment.status = "CANCELLED"
    payment.cancellation_reason = reason
    payment.cancelled_by = user_id
    payment.cancelled_at = datetime.now(timezone.utc)

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PAYMENT_CANCELLED",
        entity_type="PAYMENT",
        entity_id=payment.id,
        old_values={"status": old_status, "amount": str(payment.amount)},
        new_values={"status": "CANCELLED", "reason": reason},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_payment(db, payment.id)  # type: ignore[return-value]
