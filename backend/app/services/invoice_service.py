from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from io import BytesIO
from uuid import uuid4

from fastapi import HTTPException, status
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.dispatch import Dispatch
from app.models.invoice import Invoice, InvoiceItem
from app.models.sales_order import SalesOrder, SalesOrderItem
from app.schemas.invoice import InvoiceCreate, InvoiceItemResponse, InvoiceResponse
from app.services import audit_service, company_service, receivable_service, stock_service


def _generate_invoice_number(db: Session, prefix: str, financial_year: str) -> str:
    base = f"{prefix}/{financial_year}/"
    existing_max = (
        db.query(func.max(Invoice.invoice_number))
        .filter(Invoice.invoice_number.like(f"{base}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("/")[-1]) + 1
        except ValueError:
            seq = db.query(Invoice).count() + 1
    return f"{base}{seq:06d}"


def serialize_invoice(db: Session, invoice: Invoice) -> InvoiceResponse:
    items_out: list[InvoiceItemResponse] = []
    for item in invoice.items:
        prod = item.product
        dispatched = stock_service.get_dispatched_quantity_for_order(
            db, invoice.sales_order_id, item.product_id
        )
        qty_dec = Decimal(str(item.quantity))
        remaining = max(Decimal("0.00"), qty_dec - dispatched)
        items_out.append(
            InvoiceItemResponse(
                id=item.id,
                invoice_id=item.invoice_id,
                product_id=item.product_id,
                product_code=prod.product_code if prod else None,
                description=item.description,
                hsn_code=item.hsn_code,
                quantity=float(qty_dec),
                unit=item.unit,
                unit_price=float(item.unit_price),
                discount=float(item.discount),
                taxable_value=float(item.taxable_value),
                gst_rate=float(item.gst_rate),
                cgst_amount=float(item.cgst_amount),
                sgst_amount=float(item.sgst_amount),
                igst_amount=float(item.igst_amount),
                line_total=float(item.line_total),
                dispatched_quantity=float(dispatched),
                remaining_quantity=float(remaining),
            )
        )

    fin = receivable_service.get_invoice_financials(db, invoice)
    return InvoiceResponse(
        id=invoice.id,
        invoice_number=invoice.invoice_number,
        sales_order_id=invoice.sales_order_id,
        order_number=invoice.sales_order.order_number if invoice.sales_order else None,
        customer_id=invoice.customer_id,
        customer_name=invoice.customer.name if invoice.customer else None,
        customer_gstin=invoice.customer.gstin if invoice.customer else None,
        customer_state=invoice.customer.state if invoice.customer else None,
        invoice_date=invoice.invoice_date,
        due_date=fin["due_date"],
        financial_year=invoice.financial_year,
        place_of_supply=invoice.place_of_supply,
        taxable_value=float(invoice.taxable_value),
        cgst_amount=float(invoice.cgst_amount),
        sgst_amount=float(invoice.sgst_amount),
        igst_amount=float(invoice.igst_amount),
        total_tax=float(invoice.total_tax),
        grand_total=float(invoice.grand_total),
        paid_amount=float(fin["paid_amount"]),
        credited_amount=float(fin["credited_amount"]),
        outstanding_amount=float(fin["outstanding_amount"]),
        payment_status=fin["payment_status"],
        status=invoice.status,
        share_token=invoice.share_token,
        cancellation_reason=invoice.cancellation_reason,
        cancelled_at=invoice.cancelled_at,
        created_by=invoice.created_by,
        created_at=invoice.created_at,
        items=items_out,
    )


def get_invoices(
    db: Session,
    status_filter: str | None = None,
    customer_id: str | None = None,
    search: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Invoice], int]:
    query = db.query(Invoice).options(
        joinedload(Invoice.customer),
        joinedload(Invoice.sales_order),
        joinedload(Invoice.items).joinedload(InvoiceItem.product),
    )
    if status_filter:
        query = query.filter(Invoice.status == status_filter)
    if customer_id:
        query = query.filter(Invoice.customer_id == customer_id)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(Invoice.invoice_number.ilike(term))

    total = query.count()
    items = query.order_by(Invoice.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_invoice(db: Session, invoice_id: str) -> Invoice | None:
    return (
        db.query(Invoice)
        .options(
            joinedload(Invoice.customer),
            joinedload(Invoice.sales_order),
            joinedload(Invoice.items).joinedload(InvoiceItem.product),
        )
        .filter(Invoice.id == invoice_id)
        .first()
    )


def get_invoice_by_share_token(db: Session, share_token: str) -> Invoice | None:
    return (
        db.query(Invoice)
        .options(
            joinedload(Invoice.customer),
            joinedload(Invoice.sales_order),
            joinedload(Invoice.items).joinedload(InvoiceItem.product),
        )
        .filter(Invoice.share_token == share_token)
        .first()
    )


def create_invoice_from_order(
    db: Session,
    payload: InvoiceCreate,
    user_id: str,
    ip_address: str | None = None,
) -> Invoice:
    order = (
        db.query(SalesOrder)
        .options(
            joinedload(SalesOrder.customer),
            joinedload(SalesOrder.items).joinedload(SalesOrderItem.product),
        )
        .filter(SalesOrder.id == payload.sales_order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")

    if order.status != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only APPROVED orders can be invoiced (current status: {order.status})",
        )

    existing_posted = (
        db.query(Invoice)
        .filter(Invoice.sales_order_id == order.id, Invoice.status == "POSTED")
        .first()
    )
    if existing_posted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order already has posted invoice '{existing_posted.invoice_number}'",
        )

    company = company_service.get_or_create_company_settings(db)
    inv_number = _generate_invoice_number(db, company.invoice_prefix, company.financial_year)
    inv_date = payload.invoice_date or date.today()
    due_date = payload.due_date or (inv_date + timedelta(days=int(getattr(company, "default_payment_terms_days", 30) or 30)))
    place_of_supply = order.customer.state or company.company_state

    total_tax = (
        Decimal(str(order.cgst_amount))
        + Decimal(str(order.sgst_amount))
        + Decimal(str(order.igst_amount))
    )

    try:
        invoice = Invoice(
            id=str(uuid4()),
            invoice_number=inv_number,
            sales_order_id=order.id,
            customer_id=order.customer_id,
            invoice_date=inv_date,
            due_date=due_date,
            financial_year=company.financial_year,
            place_of_supply=place_of_supply,
            taxable_value=order.taxable_value,
            cgst_amount=order.cgst_amount,
            sgst_amount=order.sgst_amount,
            igst_amount=order.igst_amount,
            total_tax=total_tax,
            grand_total=order.grand_total,
            status="POSTED",
            share_token=str(uuid4()),
            created_by=user_id,
        )
        db.add(invoice)
        db.flush()

        for order_item in order.items:
            prod = order_item.product
            desc = f"{prod.name} {prod.pack_size or ''}".strip() if prod else "Product"
            unit = prod.pack_size_unit if prod and prod.pack_size_unit in {"packet", "piece", "carton"} else "packet"
            db.add(
                InvoiceItem(
                    id=str(uuid4()),
                    invoice_id=invoice.id,
                    product_id=order_item.product_id,
                    description=desc,
                    hsn_code=prod.hsn_code if prod else None,
                    quantity=order_item.quantity,
                    unit=unit,
                    unit_price=order_item.unit_price,
                    discount=order_item.discount,
                    taxable_value=order_item.taxable_value,
                    gst_rate=order_item.gst_rate,
                    cgst_amount=order_item.cgst_amount,
                    sgst_amount=order_item.sgst_amount,
                    igst_amount=order_item.igst_amount,
                    line_total=order_item.line_total,
                )
            )

        order.status = "INVOICED"

        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="INVOICE_POSTED",
            entity_type="INVOICE",
            entity_id=invoice.id,
            new_values={
                "invoice_number": invoice.invoice_number,
                "sales_order_id": order.id,
                "grand_total": str(invoice.grand_total),
            },
            ip_address=ip_address,
            commit=False,
        )
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create invoice: {exc}",
        )

    return get_invoice(db, invoice.id)  # type: ignore[return-value]


def cancel_invoice(
    db: Session,
    invoice_id: str,
    user_id: str,
    reason: str,
    ip_address: str | None = None,
) -> Invoice:
    invoice = get_invoice(db, invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")

    if invoice.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invoice is already cancelled")

    posted_dispatch = (
        db.query(Dispatch)
        .filter(Dispatch.invoice_id == invoice.id, Dispatch.status == "POSTED")
        .first()
    )
    if posted_dispatch:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel an invoice that already has posted dispatches; credit-note workflow required in Phase 4",
        )

    invoice.status = "CANCELLED"
    invoice.cancellation_reason = reason
    invoice.cancelled_by = user_id
    invoice.cancelled_at = datetime.now(timezone.utc)

    if invoice.sales_order and invoice.sales_order.status == "INVOICED":
        invoice.sales_order.status = "APPROVED"

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="INVOICE_CANCELLED",
        entity_type="INVOICE",
        entity_id=invoice.id,
        old_values={"status": "POSTED"},
        new_values={"status": "CANCELLED", "reason": reason},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_invoice(db, invoice.id)  # type: ignore[return-value]


def generate_invoice_pdf(db: Session, invoice: Invoice) -> bytes:
    company = company_service.get_or_create_company_settings(db)
    customer = invoice.customer

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph(f"<b>TAX INVOICE</b> — {company.company_name}", styles["Title"]))
    elements.append(Spacer(1, 4))

    header_data = [
        [
            Paragraph(
                f"<b>Seller:</b><br/>{company.company_name}<br/>"
                f"{company.company_address or ''}<br/>"
                f"State: {company.company_state} ({company.company_state_code or ''})<br/>"
                f"GSTIN: {company.company_gstin or 'N/A'}",
                styles["Normal"],
            ),
            Paragraph(
                f"<b>Invoice No:</b> {invoice.invoice_number}<br/>"
                f"<b>Invoice Date:</b> {invoice.invoice_date.strftime('%d/%m/%Y')}<br/>"
                f"<b>Order Ref:</b> {invoice.sales_order.order_number if invoice.sales_order else ''}<br/>"
                f"<b>Financial Year:</b> {invoice.financial_year}<br/>"
                f"<b>Place of Supply:</b> {invoice.place_of_supply}<br/>"
                f"<b>Status:</b> {invoice.status}",
                styles["Normal"],
            ),
        ],
        [
            Paragraph(
                f"<b>Bill To:</b><br/>{customer.name if customer else ''}<br/>"
                f"{customer.address or ''}<br/>"
                f"{', '.join(filter(None, [customer.city if customer else None, customer.state if customer else None, customer.pincode if customer else None]))}<br/>"
                f"GSTIN: {customer.gstin or 'Unregistered'}",
                styles["Normal"],
            ),
            Paragraph(
                "<b>O2A — Order to Audit</b><br/>"
                "From Order to Audit<br/>"
                "System-generated GST Tax Invoice",
                styles["Normal"],
            ),
        ],
    ]
    header_table = Table(header_data, colWidths=[90 * mm, 88 * mm])
    header_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.75, colors.grey),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(header_table)
    elements.append(Spacer(1, 10))

    item_rows = [
        ["#", "Product", "HSN", "Qty", "Rate (Rs.)", "Taxable (Rs.)", "GST %", "Tax (Rs.)", "Total (Rs.)"]
    ]
    for idx, item in enumerate(invoice.items, start=1):
        line_tax = (
            Decimal(str(item.cgst_amount))
            + Decimal(str(item.sgst_amount))
            + Decimal(str(item.igst_amount))
        )
        item_rows.append(
            [
                str(idx),
                item.description,
                item.hsn_code or "-",
                f"{Decimal(str(item.quantity)):.0f}",
                f"{Decimal(str(item.unit_price)):,.2f}",
                f"{Decimal(str(item.taxable_value)):,.2f}",
                f"{Decimal(str(item.gst_rate)):.1f}%",
                f"{line_tax:,.2f}",
                f"{Decimal(str(item.line_total)):,.2f}",
            ]
        )

    items_table = Table(
        item_rows,
        colWidths=[8 * mm, 48 * mm, 18 * mm, 14 * mm, 20 * mm, 22 * mm, 14 * mm, 17 * mm, 17 * mm],
    )
    items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4F46E5")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ALIGN", (3, 1), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(items_table)
    elements.append(Spacer(1, 10))

    summary_rows = [
        ["Taxable Value", f"Rs. {Decimal(str(invoice.taxable_value)):,.2f}"],
        ["CGST", f"Rs. {Decimal(str(invoice.cgst_amount)):,.2f}"],
        ["SGST", f"Rs. {Decimal(str(invoice.sgst_amount)):,.2f}"],
        ["IGST", f"Rs. {Decimal(str(invoice.igst_amount)):,.2f}"],
        ["Grand Total", f"Rs. {Decimal(str(invoice.grand_total)):,.2f}"],
    ]
    summary_table = Table(summary_rows, colWidths=[45 * mm, 38 * mm], hAlign="RIGHT")
    summary_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#EEF2FF")),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(summary_table)
    elements.append(Spacer(1, 18))
    elements.append(Paragraph("Authorized Signatory — O2A Foods Pvt. Ltd.", styles["Normal"]))

    doc.build(elements)
    return buffer.getvalue()
