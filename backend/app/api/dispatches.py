from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.dispatch import DispatchCreate, DispatchResponse
from app.services import dispatch_service

router = APIRouter()

dispatch_readers = RoleChecker(["ADMIN", "SALESMAN", "ACCOUNTANT", "OWNER", "AUDITOR"])
admin_only = RoleChecker(["ADMIN"])


def _user_has_role(user: User, role_name: str) -> bool:
    return any(r.name.upper() == role_name.upper() for r in user.roles)


@router.get("/")
@router.get("", include_in_schema=False)
async def list_dispatches(
    invoice_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(dispatch_readers),
):
    skip = (page - 1) * page_size
    items, total = dispatch_service.get_dispatches(
        db=db,
        invoice_id=invoice_id,
        status_filter=status_filter,
        skip=skip,
        limit=page_size,
    )
    is_salesman_only = _user_has_role(current_user, "SALESMAN") and not any(
        _user_has_role(current_user, r) for r in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR")
    )
    if is_salesman_only:
        items = [
            d
            for d in items
            if d.invoice and d.invoice.sales_order and d.invoice.sales_order.salesman_id == current_user.id
        ]
        total = len(items)

    return {
        "items": [dispatch_service.serialize_dispatch(d) for d in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=DispatchResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=DispatchResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_dispatch(
    request: Request,
    payload: DispatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    ip = request.client.host if request.client else None
    dispatch = dispatch_service.create_dispatch(
        db=db,
        payload=payload,
        user_id=current_user.id,
        ip_address=ip,
    )
    return dispatch_service.serialize_dispatch(dispatch)


@router.get("/{dispatch_id}", response_model=DispatchResponse)
async def get_dispatch(
    dispatch_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(dispatch_readers),
):
    dispatch = dispatch_service.get_dispatch(db, dispatch_id)
    if not dispatch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dispatch not found")
    return dispatch_service.serialize_dispatch(dispatch)


@router.post("/{dispatch_id}/post", response_model=DispatchResponse)
async def post_dispatch(
    dispatch_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    ip = request.client.host if request.client else None
    dispatch = dispatch_service.post_dispatch(
        db=db,
        dispatch_id=dispatch_id,
        user_id=current_user.id,
        ip_address=ip,
    )
    return dispatch_service.serialize_dispatch(dispatch)
