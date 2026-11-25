from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.credit_note import (
    CreditNoteCancelRequest,
    CreditNoteCreate,
    CreditNoteResponse,
)
from app.services import credit_note_service

router = APIRouter()

cn_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR"])
cn_writers = RoleChecker(["ADMIN"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_credit_notes(
    invoice_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(cn_readers),
):
    skip = (page - 1) * page_size
    items, total = credit_note_service.get_credit_notes(
        db=db,
        invoice_id=invoice_id,
        status_filter=status_filter,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [credit_note_service.serialize_credit_note(cn) for cn in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=CreditNoteResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=CreditNoteResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_credit_note(
    request: Request,
    payload: CreditNoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(cn_writers),
):
    ip = request.client.host if request.client else None
    cn = credit_note_service.create_credit_note(db, payload, current_user.id, ip_address=ip)
    return credit_note_service.serialize_credit_note(cn)


@router.get("/{cn_id}", response_model=CreditNoteResponse)
async def get_credit_note(
    cn_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(cn_readers),
):
    cn = credit_note_service.get_credit_note(db, cn_id)
    if not cn:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credit note not found")
    return credit_note_service.serialize_credit_note(cn)


@router.post("/{cn_id}/post", response_model=CreditNoteResponse)
async def post_credit_note(
    cn_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(cn_writers),
):
    ip = request.client.host if request.client else None
    cn = credit_note_service.post_credit_note(db, cn_id, current_user.id, ip_address=ip)
    return credit_note_service.serialize_credit_note(cn)


@router.post("/{cn_id}/cancel", response_model=CreditNoteResponse)
async def cancel_credit_note(
    cn_id: str,
    request: Request,
    payload: CreditNoteCancelRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(cn_writers),
):
    ip = request.client.host if request.client else None
    cn = credit_note_service.cancel_credit_note(db, cn_id, current_user.id, payload.reason, ip_address=ip)
    return credit_note_service.serialize_credit_note(cn)
