from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.payment import (
    PaymentAllocateRequest,
    PaymentCancelRequest,
    PaymentCreate,
    PaymentResponse,
)
from app.services import payment_service

router = APIRouter()

payment_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR"])
payment_writers = RoleChecker(["ADMIN"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_payments(
    customer_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    payment_method: str | None = Query(default=None),
    unallocated_only: bool = Query(default=False),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(payment_readers),
):
    skip = (page - 1) * page_size
    items, total = payment_service.get_payments(
        db=db,
        customer_id=customer_id,
        status_filter=status_filter,
        payment_method=payment_method,
        unallocated_only=unallocated_only,
        date_from=date_from,
        date_to=date_to,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [payment_service.serialize_payment(p) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/unallocated")
async def list_unallocated_payments(
    customer_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(payment_readers),
):
    items, total = payment_service.get_payments(
        db=db,
        customer_id=customer_id,
        unallocated_only=True,
        skip=0,
        limit=100,
    )
    return {
        "items": [payment_service.serialize_payment(p) for p in items],
        "total": total,
    }


@router.post("/", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_payment(
    request: Request,
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(payment_writers),
):
    ip = request.client.host if request.client else None
    p = payment_service.create_payment(db, payload, current_user.id, ip_address=ip)
    return payment_service.serialize_payment(p)


@router.get("/{payment_id}", response_model=PaymentResponse)
async def get_payment(
    payment_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(payment_readers),
):
    p = payment_service.get_payment(db, payment_id)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    return payment_service.serialize_payment(p)


@router.post("/{payment_id}/post", response_model=PaymentResponse)
async def post_payment(
    payment_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(payment_writers),
):
    ip = request.client.host if request.client else None
    p = payment_service.post_payment(db, payment_id, current_user.id, ip_address=ip)
    return payment_service.serialize_payment(p)


@router.post("/{payment_id}/allocate", response_model=PaymentResponse)
async def allocate_payment(
    payment_id: str,
    request: Request,
    payload: PaymentAllocateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(payment_writers),
):
    ip = request.client.host if request.client else None
    p = payment_service.allocate_payment(db, payment_id, payload.allocations, current_user.id, ip_address=ip)
    return payment_service.serialize_payment(p)


@router.post("/{payment_id}/cancel", response_model=PaymentResponse)
async def cancel_payment(
    payment_id: str,
    request: Request,
    payload: PaymentCancelRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(payment_writers),
):
    ip = request.client.host if request.client else None
    p = payment_service.cancel_payment(db, payment_id, current_user.id, payload.reason, ip_address=ip)
    return payment_service.serialize_payment(p)
