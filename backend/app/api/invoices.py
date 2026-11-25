from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.invoice import InvoiceCancelRequest, InvoiceCreate, InvoiceResponse
from app.services import invoice_service

router = APIRouter()

invoice_readers = RoleChecker(["ADMIN", "SALESMAN", "ACCOUNTANT", "OWNER", "AUDITOR"])
admin_only = RoleChecker(["ADMIN"])


def _user_has_role(user: User, role_name: str) -> bool:
    return any(r.name.upper() == role_name.upper() for r in user.roles)


@router.get("/")
@router.get("", include_in_schema=False)
async def list_invoices(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    customer_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(invoice_readers),
):
    skip = (page - 1) * page_size
    items, total = invoice_service.get_invoices(
        db=db,
        status_filter=status_filter,
        customer_id=customer_id,
        search=search,
        skip=skip,
        limit=page_size,
    )
    is_salesman_only = _user_has_role(current_user, "SALESMAN") and not any(
        _user_has_role(current_user, r) for r in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR")
    )
    if is_salesman_only:
        items = [i for i in items if i.sales_order and i.sales_order.salesman_id == current_user.id]
        total = len(items)

    return {
        "items": [invoice_service.serialize_invoice(db, inv) for inv in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_invoice(
    request: Request,
    payload: InvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    ip = request.client.host if request.client else None
    invoice = invoice_service.create_invoice_from_order(
        db=db,
        payload=payload,
        user_id=current_user.id,
        ip_address=ip,
    )
    return invoice_service.serialize_invoice(db, invoice)


@router.get("/shared/{share_token}/pdf")
async def download_shared_invoice_pdf(
    share_token: str,
    db: Session = Depends(get_db),
):
    invoice = invoice_service.get_invoice_by_share_token(db, share_token)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared invoice not found")
    pdf_bytes = invoice_service.generate_invoice_pdf(db, invoice)
    safe_filename = invoice.invoice_number.replace("/", "-")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{safe_filename}.pdf"'},
    )


@router.get("/{invoice_id}", response_model=InvoiceResponse)
async def get_invoice(
    invoice_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(invoice_readers),
):
    invoice = invoice_service.get_invoice(db, invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")

    is_salesman_only = _user_has_role(current_user, "SALESMAN") and not any(
        _user_has_role(current_user, r) for r in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR")
    )
    if is_salesman_only and (not invoice.sales_order or invoice.sales_order.salesman_id != current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this invoice")

    return invoice_service.serialize_invoice(db, invoice)


@router.get("/{invoice_id}/pdf")
async def download_invoice_pdf(
    invoice_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(invoice_readers),
):
    invoice = invoice_service.get_invoice(db, invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")

    is_salesman_only = _user_has_role(current_user, "SALESMAN") and not any(
        _user_has_role(current_user, r) for r in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR")
    )
    if is_salesman_only and (not invoice.sales_order or invoice.sales_order.salesman_id != current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to download this invoice")

    pdf_bytes = invoice_service.generate_invoice_pdf(db, invoice)
    safe_filename = invoice.invoice_number.replace("/", "-")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename}.pdf"'},
    )


@router.post("/{invoice_id}/cancel", response_model=InvoiceResponse)
async def cancel_invoice(
    invoice_id: str,
    request: Request,
    payload: InvoiceCancelRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    ip = request.client.host if request.client else None
    invoice = invoice_service.cancel_invoice(
        db=db,
        invoice_id=invoice_id,
        user_id=current_user.id,
        reason=payload.reason,
        ip_address=ip,
    )
    return invoice_service.serialize_invoice(db, invoice)
