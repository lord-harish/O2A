from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.credit_note import CreditNote
from app.models.customer import Customer
from app.models.invoice import Invoice
from app.models.payment import Payment, PaymentAllocation


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def effective_due_date(invoice: Invoice) -> date:
    if invoice.due_date is not None:
        return invoice.due_date
    return invoice.invoice_date + timedelta(days=30)


def get_invoices_financials_map(
    db: Session,
    invoices: list[Invoice],
    as_of_date: date | None = None,
) -> dict[str, dict]:
    if not invoices:
        return {}

    ref_date = as_of_date or date.today()
    inv_ids = [inv.id for inv in invoices]

    paid_rows = (
        db.query(
            PaymentAllocation.invoice_id,
            func.coalesce(func.sum(PaymentAllocation.allocated_amount), 0),
        )
        .join(Payment, PaymentAllocation.payment_id == Payment.id)
        .filter(
            PaymentAllocation.invoice_id.in_(inv_ids),
            Payment.status == "POSTED",
        )
        .group_by(PaymentAllocation.invoice_id)
        .all()
    )
    paid_map = {inv_id: _q2(Decimal(str(amt or 0))) for inv_id, amt in paid_rows}

    cn_rows = (
        db.query(
            CreditNote.invoice_id,
            func.coalesce(func.sum(CreditNote.total_amount), 0),
        )
        .filter(
            CreditNote.invoice_id.in_(inv_ids),
            CreditNote.status == "POSTED",
        )
        .group_by(CreditNote.invoice_id)
        .all()
    )
    cn_map = {inv_id: _q2(Decimal(str(amt or 0))) for inv_id, amt in cn_rows}

    result: dict[str, dict] = {}
    for inv in invoices:
        due = effective_due_date(inv)
        grand = _q2(Decimal(str(inv.grand_total)))
        paid = paid_map.get(inv.id, Decimal("0.00"))
        credited = cn_map.get(inv.id, Decimal("0.00"))

        if inv.status == "CANCELLED":
            outstanding = Decimal("0.00")
            pay_status = "CANCELLED"
        else:
            outstanding = max(Decimal("0.00"), _q2(grand - paid - credited))
            if outstanding == Decimal("0.00"):
                pay_status = "CREDITED" if inv.status == "CREDITED" or (credited >= grand and grand > Decimal("0.00")) else "PAID"
            elif paid > Decimal("0.00") or credited > Decimal("0.00"):
                pay_status = "OVERDUE" if due < ref_date else "PARTIALLY_PAID"
            else:
                pay_status = "OVERDUE" if due < ref_date else "UNPAID"

        result[inv.id] = {
            "due_date": due,
            "paid_amount": paid,
            "credited_amount": credited,
            "outstanding_amount": outstanding,
            "payment_status": pay_status,
        }
    return result


def get_invoice_financials(db: Session, invoice: Invoice, as_of_date: date | None = None) -> dict:
    return get_invoices_financials_map(db, [invoice], as_of_date=as_of_date)[invoice.id]


def get_receivables_summary(
    db: Session,
    customer_id: str | None = None,
    as_of_date: date | None = None,
) -> dict:
    ref_date = as_of_date or date.today()
    query = (
        db.query(Invoice)
        .options(joinedload(Invoice.customer))
        .filter(Invoice.status.in_(["POSTED", "CREDITED"]))
    )
    if customer_id:
        query = query.filter(Invoice.customer_id == customer_id)

    invoices = query.order_by(Invoice.invoice_date.desc(), Invoice.created_at.desc()).all()
    fin_map = get_invoices_financials_map(db, invoices, as_of_date=ref_date)

    # Also track unallocated customer credits from POSTED payments
    pay_query = db.query(Payment).filter(Payment.status == "POSTED")
    if customer_id:
        pay_query = pay_query.filter(Payment.customer_id == customer_id)
    posted_payments = pay_query.all()
    total_unallocated_by_cust: dict[str, Decimal] = {}
    if posted_payments:
        alloc_rows = (
            db.query(PaymentAllocation.payment_id, func.coalesce(func.sum(PaymentAllocation.allocated_amount), 0))
            .filter(PaymentAllocation.payment_id.in_([p.id for p in posted_payments]))
            .group_by(PaymentAllocation.payment_id)
            .all()
        )
        alloc_by_pay = {pid: _q2(Decimal(str(amt or 0))) for pid, amt in alloc_rows}
        for p in posted_payments:
            unalloc = max(Decimal("0.00"), _q2(Decimal(str(p.amount))) - alloc_by_pay.get(p.id, Decimal("0.00")))
            if unalloc > Decimal("0.00"):
                total_unallocated_by_cust[p.customer_id] = total_unallocated_by_cust.get(p.customer_id, Decimal("0.00")) + unalloc

    invoice_rows: list[dict] = []
    by_customer: dict[str, dict] = {}

    for inv in invoices:
        fin = fin_map[inv.id]
        due = fin["due_date"]
        outstanding = fin["outstanding_amount"]
        paid = fin["paid_amount"]
        credited = fin["credited_amount"]
        grand = _q2(Decimal(str(inv.grand_total)))
        overdue_amt = outstanding if (outstanding > Decimal("0.00") and due < ref_date) else Decimal("0.00")

        invoice_rows.append(
            {
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "invoice_date": str(inv.invoice_date),
                "due_date": str(due),
                "customer_id": inv.customer_id,
                "customer_name": inv.customer.name if inv.customer else "",
                "grand_total": float(grand),
                "credited_amount": float(credited),
                "paid_amount": float(paid),
                "outstanding_amount": float(outstanding),
                "payment_status": fin["payment_status"],
                "days_overdue": max(0, (ref_date - due).days) if outstanding > Decimal("0.00") else 0,
            }
        )

        cust_entry = by_customer.setdefault(
            inv.customer_id,
            {
                "customer_id": inv.customer_id,
                "customer_code": inv.customer.customer_code if inv.customer else "",
                "customer_name": inv.customer.name if inv.customer else "",
                "customer_type": inv.customer.type if inv.customer else "",
                "invoice_count": 0,
                "invoiced_total": Decimal("0.00"),
                "credited_total": Decimal("0.00"),
                "paid_total": Decimal("0.00"),
                "outstanding_total": Decimal("0.00"),
                "overdue_total": Decimal("0.00"),
                "unallocated_payments": total_unallocated_by_cust.get(inv.customer_id, Decimal("0.00")),
            },
        )
        cust_entry["invoice_count"] += 1
        cust_entry["invoiced_total"] += grand
        cust_entry["credited_total"] += credited
        cust_entry["paid_total"] += paid
        cust_entry["outstanding_total"] += outstanding
        cust_entry["overdue_total"] += overdue_amt

    customers_out = [
        {
            "customer_id": c["customer_id"],
            "customer_code": c["customer_code"],
            "customer_name": c["customer_name"],
            "customer_type": c["customer_type"],
            "invoice_count": c["invoice_count"],
            "invoiced_total": float(_q2(c["invoiced_total"])),
            "credited_total": float(_q2(c["credited_total"])),
            "paid_total": float(_q2(c["paid_total"])),
            "outstanding_total": float(_q2(c["outstanding_total"])),
            "overdue_total": float(_q2(c["overdue_total"])),
            "unallocated_payments": float(_q2(c["unallocated_payments"])),
        }
        for c in sorted(by_customer.values(), key=lambda x: x["outstanding_total"], reverse=True)
    ]

    total_outstanding = sum((Decimal(str(c["outstanding_total"])) for c in customers_out), Decimal("0.00"))
    total_overdue = sum((Decimal(str(c["overdue_total"])) for c in customers_out), Decimal("0.00"))
    total_collected = sum((Decimal(str(p.amount)) for p in posted_payments), Decimal("0.00"))

    return {
        "as_of_date": str(ref_date),
        "total_outstanding": float(_q2(total_outstanding)),
        "total_overdue": float(_q2(total_overdue)),
        "total_collected": float(_q2(total_collected)),
        "customers": customers_out,
        "invoices": invoice_rows,
    }


def get_receivable_ageing(
    db: Session,
    as_of_date: date | None = None,
    customer_id: str | None = None,
) -> dict:
    ref_date = as_of_date or date.today()
    query = (
        db.query(Invoice)
        .options(joinedload(Invoice.customer))
        .filter(Invoice.status.in_(["POSTED", "CREDITED"]))
    )
    if customer_id:
        query = query.filter(Invoice.customer_id == customer_id)

    invoices = query.all()
    fin_map = get_invoices_financials_map(db, invoices, as_of_date=ref_date)

    buckets_by_cust: dict[str, dict] = {}
    for inv in invoices:
        fin = fin_map[inv.id]
        outstanding = fin["outstanding_amount"]
        if outstanding <= Decimal("0.00"):
            continue
        due = fin["due_date"]
        age = (ref_date - due).days

        entry = buckets_by_cust.setdefault(
            inv.customer_id,
            {
                "customer_id": inv.customer_id,
                "customer_code": inv.customer.customer_code if inv.customer else "",
                "customer_name": inv.customer.name if inv.customer else "",
                "current": Decimal("0.00"),
                "days_1_30": Decimal("0.00"),
                "days_31_60": Decimal("0.00"),
                "days_61_90": Decimal("0.00"),
                "days_90_plus": Decimal("0.00"),
                "total": Decimal("0.00"),
            },
        )
        if age <= 0:
            entry["current"] += outstanding
        elif age <= 30:
            entry["days_1_30"] += outstanding
        elif age <= 60:
            entry["days_31_60"] += outstanding
        elif age <= 90:
            entry["days_61_90"] += outstanding
        else:
            entry["days_90_plus"] += outstanding
        entry["total"] += outstanding

    items = [
        {
            "customer_id": c["customer_id"],
            "customer_code": c["customer_code"],
            "customer_name": c["customer_name"],
            "current": float(_q2(c["current"])),
            "days_1_30": float(_q2(c["days_1_30"])),
            "days_31_60": float(_q2(c["days_31_60"])),
            "days_61_90": float(_q2(c["days_61_90"])),
            "days_90_plus": float(_q2(c["days_90_plus"])),
            "total": float(_q2(c["total"])),
        }
        for c in sorted(buckets_by_cust.values(), key=lambda x: x["total"], reverse=True)
    ]

    grand_total = {
        "current": float(_q2(sum((Decimal(str(i["current"])) for i in items), Decimal("0.00")))),
        "days_1_30": float(_q2(sum((Decimal(str(i["days_1_30"])) for i in items), Decimal("0.00")))),
        "days_31_60": float(_q2(sum((Decimal(str(i["days_31_60"])) for i in items), Decimal("0.00")))),
        "days_61_90": float(_q2(sum((Decimal(str(i["days_61_90"])) for i in items), Decimal("0.00")))),
        "days_90_plus": float(_q2(sum((Decimal(str(i["days_90_plus"])) for i in items), Decimal("0.00")))),
        "total": float(_q2(sum((Decimal(str(i["total"])) for i in items), Decimal("0.00")))),
    }
    return {
        "as_of_date": str(ref_date),
        "items": items,
        "grand_total": grand_total,
    }


def get_customer_statement(
    db: Session,
    customer_id: str,
    date_from: date | None = None,
    date_to: date | None = None,
) -> dict:
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        return {"customer": None, "opening_balance": 0.0, "closing_balance": 0.0, "entries": []}

    invoices = (
        db.query(Invoice)
        .filter(Invoice.customer_id == customer_id, Invoice.status.in_(["POSTED", "CREDITED"]))
        .all()
    )
    payments = (
        db.query(Payment)
        .filter(Payment.customer_id == customer_id, Payment.status == "POSTED")
        .all()
    )
    credit_notes = (
        db.query(CreditNote)
        .join(Invoice, CreditNote.invoice_id == Invoice.id)
        .filter(Invoice.customer_id == customer_id, CreditNote.status == "POSTED")
        .all()
    )

    events: list[dict] = []
    for inv in invoices:
        events.append(
            {
                "date": inv.invoice_date,
                "sort_order": 1,
                "document_type": "INVOICE",
                "document_id": inv.id,
                "document_number": inv.invoice_number,
                "description": f"GST Invoice ({inv.place_of_supply})",
                "debit": _q2(Decimal(str(inv.grand_total))),
                "credit": Decimal("0.00"),
            }
        )
    for cn in credit_notes:
        events.append(
            {
                "date": cn.credit_note_date,
                "sort_order": 2,
                "document_type": "CREDIT_NOTE",
                "document_id": cn.id,
                "document_number": cn.credit_note_number,
                "description": f"Credit Note ({cn.credit_type}): {cn.reason}",
                "debit": Decimal("0.00"),
                "credit": _q2(Decimal(str(cn.total_amount))),
            }
        )
    for pay in payments:
        events.append(
            {
                "date": pay.payment_date,
                "sort_order": 3,
                "document_type": "PAYMENT",
                "document_id": pay.id,
                "document_number": pay.payment_number,
                "description": f"Payment ({pay.payment_method})" + (f" Ref: {pay.reference_number}" if pay.reference_number else ""),
                "debit": Decimal("0.00"),
                "credit": _q2(Decimal(str(pay.amount))),
            }
        )

    events.sort(key=lambda e: (e["date"], e["sort_order"], e["document_number"]))

    opening = Decimal("0.00")
    running = Decimal("0.00")
    rows: list[dict] = []

    for ev in events:
        if date_from and ev["date"] < date_from:
            opening += ev["debit"] - ev["credit"]
            running = opening
            continue
        if date_to and ev["date"] > date_to:
            continue
        running += ev["debit"] - ev["credit"]
        rows.append(
            {
                "date": str(ev["date"]),
                "document_type": ev["document_type"],
                "document_id": ev["document_id"],
                "document_number": ev["document_number"],
                "description": ev["description"],
                "debit": float(ev["debit"]),
                "credit": float(ev["credit"]),
                "balance": float(_q2(running)),
            }
        )

    return {
        "customer_id": customer.id,
        "customer_code": customer.customer_code,
        "customer_name": customer.name,
        "customer_gstin": customer.gstin,
        "opening_balance": float(_q2(opening)),
        "closing_balance": float(_q2(running)),
        "entries": rows,
    }
