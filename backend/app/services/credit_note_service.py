from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.credit_note import CreditNote
from app.models.invoice import Invoice, InvoiceItem
from app.schemas.credit_note import CreditNoteCreate, CreditNoteResponse
from app.services import audit_service, company_service, receivable_service, stock_service


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _generate_credit_note_number(db: Session, fy: str) -> str:
    prefix = f"CN/{fy}/"
    existing_max = (
        db.query(func.max(CreditNote.credit_note_number))
        .filter(CreditNote.credit_note_number.like(f"{prefix}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("/")[-1]) + 1
        except ValueError:
            seq = db.query(CreditNote).count() + 1
    return f"{prefix}{seq:06d}"


def serialize_credit_note(cn: CreditNote) -> CreditNoteResponse:
    inv = cn.invoice
    return CreditNoteResponse(
        id=cn.id,
        credit_note_number=cn.credit_note_number,
        invoice_id=cn.invoice_id,
        invoice_number=inv.invoice_number if inv else None,
        customer_id=inv.customer_id if inv else None,
        customer_name=inv.customer.name if inv and inv.customer else None,
        credit_note_date=cn.credit_note_date,
        credit_type=cn.credit_type,
        reason=cn.reason,
        taxable_amount=float(_q2(Decimal(str(cn.taxable_amount)))),
        cgst_amount=float(_q2(Decimal(str(cn.cgst_amount)))),
        sgst_amount=float(_q2(Decimal(str(cn.sgst_amount)))),
        igst_amount=float(_q2(Decimal(str(cn.igst_amount)))),
        total_amount=float(_q2(Decimal(str(cn.total_amount)))),
        restock_items=cn.restock_items,
        status=cn.status,
        posted_at=cn.posted_at,
        created_by=cn.created_by,
        created_at=cn.created_at,
    )


def get_credit_note(db: Session, cn_id: str) -> CreditNote | None:
    return (
        db.query(CreditNote)
        .options(joinedload(CreditNote.invoice).joinedload(Invoice.customer))
        .filter(CreditNote.id == cn_id)
        .first()
    )


def get_credit_notes(
    db: Session,
    invoice_id: str | None = None,
    status_filter: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> tuple[list[CreditNote], int]:
    query = db.query(CreditNote).options(
        joinedload(CreditNote.invoice).joinedload(Invoice.customer)
    )
    if invoice_id:
        query = query.filter(CreditNote.invoice_id == invoice_id)
    if status_filter:
        query = query.filter(CreditNote.status == status_filter)
    total = query.count()
    items = query.order_by(CreditNote.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def create_credit_note(
    db: Session,
    payload: CreditNoteCreate,
    user_id: str,
    ip_address: str | None = None,
) -> CreditNote:
    inv = (
        db.query(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.customer))
        .filter(Invoice.id == payload.invoice_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")
    if inv.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot issue credit note on a cancelled invoice")

    inv_taxable = _q2(Decimal(str(inv.taxable_value)))
    inv_grand = _q2(Decimal(str(inv.grand_total)))
    fin = receivable_service.get_invoice_financials(db, inv)
    already_credited = fin["credited_amount"]
    remaining_creditable = _q2(inv_grand - already_credited)
    if remaining_creditable <= Decimal("0.00"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invoice has already been fully credited",
        )

    if payload.taxable_amount is None:
        # Credit full remaining balance proportionally
        ratio = remaining_creditable / inv_grand if inv_grand > Decimal("0") else Decimal("1")
        taxable = _q2(inv_taxable * ratio)
        cgst = _q2(Decimal(str(inv.cgst_amount)) * ratio)
        sgst = _q2(Decimal(str(inv.sgst_amount)) * ratio)
        igst = _q2(Decimal(str(inv.igst_amount)) * ratio)
        total = _q2(taxable + cgst + sgst + igst)
    else:
        taxable = _q2(Decimal(str(payload.taxable_amount)))
        ratio = taxable / inv_taxable if inv_taxable > Decimal("0") else Decimal("0")
        cgst = _q2(Decimal(str(inv.cgst_amount)) * ratio)
        sgst = _q2(Decimal(str(inv.sgst_amount)) * ratio)
        igst = _q2(Decimal(str(inv.igst_amount)) * ratio)
        total = _q2(taxable + cgst + sgst + igst)

    if total > remaining_creditable + Decimal("0.05"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Credit note total ({total}) exceeds remaining creditable invoice amount ({remaining_creditable})",
        )
    if total > remaining_creditable:
        total = remaining_creditable

    company = company_service.get_or_create_company_settings(db)
    cn = CreditNote(
        id=str(uuid4()),
        credit_note_number=_generate_credit_note_number(db, company.financial_year),
        invoice_id=inv.id,
        credit_note_date=payload.credit_note_date or date.today(),
        credit_type=payload.credit_type,
        reason=payload.reason,
        taxable_amount=taxable,
        cgst_amount=cgst,
        sgst_amount=sgst,
        igst_amount=igst,
        total_amount=total,
        restock_items=bool(payload.restock_items and payload.credit_type == "SALES_RETURN"),
        status="DRAFT",
        created_by=user_id,
    )
    db.add(cn)
    db.flush()

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="CREDIT_NOTE_CREATED",
        entity_type="CREDIT_NOTE",
        entity_id=cn.id,
        new_values={
            "credit_note_number": cn.credit_note_number,
            "invoice_id": inv.id,
            "credit_type": cn.credit_type,
            "total_amount": str(cn.total_amount),
        },
        ip_address=ip_address,
        commit=False,
    )

    if payload.post_immediately:
        _apply_credit_note_post(db, cn, inv, user_id, ip_address)

    db.commit()
    return get_credit_note(db, cn.id)  # type: ignore[return-value]


def _apply_credit_note_post(
    db: Session,
    cn: CreditNote,
    inv: Invoice,
    user_id: str,
    ip_address: str | None = None,
) -> None:
    inv_grand = _q2(Decimal(str(inv.grand_total)))
    fin = receivable_service.get_invoice_financials(db, inv)
    new_credited = _q2(fin["credited_amount"] + Decimal(str(cn.total_amount)))
    if new_credited > inv_grand + Decimal("0.05"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Credit note total exceeds remaining creditable balance on invoice",
        )

    cn.status = "POSTED"
    cn.posted_at = datetime.now(timezone.utc)

    # Preserve original invoice; mark CREDITED when fully covered by credit notes
    if new_credited >= inv_grand - Decimal("0.01"):
        inv.status = "CREDITED"
        inv.cancellation_reason = cn.reason

    # Only physical Sales Return restores Finished Goods stock (Financial credit note never moves stock)
    if cn.credit_type == "SALES_RETURN" and cn.restock_items:
        ratio = _q2(Decimal(str(cn.total_amount))) / inv_grand if inv_grand > Decimal("0") else Decimal("1")
        for item in inv.items:
            ret_qty = (Decimal(str(item.quantity)) * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if ret_qty > Decimal("0"):
                stock_service.record_stock_movement(
                    db=db,
                    item_type="FINISHED_GOOD",
                    item_id=item.product_id,
                    movement_type="SALES_RETURN",
                    quantity=ret_qty,
                    unit=item.unit or "packet",
                    source_type="CREDIT_NOTE",
                    source_id=cn.id,
                    notes=f"Sales Return ({cn.credit_note_number}) against {inv.invoice_number}",
                    created_by=user_id,
                    commit=False,
                )

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="CREDIT_NOTE_POSTED",
        entity_type="CREDIT_NOTE",
        entity_id=cn.id,
        new_values={
            "credit_note_number": cn.credit_note_number,
            "invoice_number": inv.invoice_number,
            "restocked": cn.restock_items,
            "total_amount": str(cn.total_amount),
        },
        ip_address=ip_address,
        commit=False,
    )


def post_credit_note(
    db: Session,
    cn_id: str,
    user_id: str,
    ip_address: str | None = None,
) -> CreditNote:
    cn = get_credit_note(db, cn_id)
    if not cn:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credit note not found")
    if cn.status != "DRAFT":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Cannot post credit note in status '{cn.status}'")

    inv = (
        db.query(Invoice)
        .options(joinedload(Invoice.items))
        .filter(Invoice.id == cn.invoice_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked invoice not found")

    _apply_credit_note_post(db, cn, inv, user_id, ip_address)
    db.commit()
    return get_credit_note(db, cn.id)  # type: ignore[return-value]


def cancel_credit_note(
    db: Session,
    cn_id: str,
    user_id: str,
    reason: str,
    ip_address: str | None = None,
) -> CreditNote:
    cn = get_credit_note(db, cn_id)
    if not cn:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credit note not found")
    if cn.status != "DRAFT":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only DRAFT credit notes can be cancelled")

    cn.status = "CANCELLED"
    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="CREDIT_NOTE_CANCELLED",
        entity_type="CREDIT_NOTE",
        entity_id=cn.id,
        new_values={"credit_note_number": cn.credit_note_number, "reason": reason},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_credit_note(db, cn.id)  # type: ignore[return-value]
