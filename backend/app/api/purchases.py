from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.purchase import PurchaseCancelRequest, PurchaseCreate, PurchaseResponse
from app.services import purchase_service

router = APIRouter()

purchase_readers = RoleChecker(["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER", "AUDITOR"])
purchase_writers = RoleChecker(["ADMIN", "PRODUCTION"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_purchases(
    status_filter: str | None = Query(default=None, alias="status"),
    supplier_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(purchase_readers),
):
    skip = (page - 1) * page_size
    items, total = purchase_service.get_purchases(
        db=db,
        status_filter=status_filter,
        supplier_id=supplier_id,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [purchase_service.serialize_purchase(db, p) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=PurchaseResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=PurchaseResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_purchase(
    request: Request,
    payload: PurchaseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(purchase_writers),
):
    ip = request.client.host if request.client else None
    p = purchase_service.create_purchase(db, payload, current_user.id, ip_address=ip)
    return purchase_service.serialize_purchase(db, p)


@router.get("/{purchase_id}", response_model=PurchaseResponse)
async def get_purchase(
    purchase_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(purchase_readers),
):
    p = purchase_service.get_purchase(db, purchase_id)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found")
    return purchase_service.serialize_purchase(db, p)


@router.post("/{purchase_id}/post", response_model=PurchaseResponse)
async def post_purchase(
    purchase_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(purchase_writers),
):
    ip = request.client.host if request.client else None
    p = purchase_service.post_purchase(db, purchase_id, current_user.id, ip_address=ip)
    return purchase_service.serialize_purchase(db, p)


@router.post("/{purchase_id}/cancel", response_model=PurchaseResponse)
async def cancel_purchase(
    purchase_id: str,
    request: Request,
    payload: PurchaseCancelRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(purchase_writers),
):
    ip = request.client.host if request.client else None
    p = purchase_service.cancel_purchase(db, purchase_id, current_user.id, payload.reason, ip_address=ip)
    return purchase_service.serialize_purchase(db, p)
