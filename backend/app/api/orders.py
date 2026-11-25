from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.sales_order import (
    OrderRejectRequest,
    SalesOrderCreate,
    SalesOrderResponse,
    SalesOrderUpdate,
)
from app.schemas.stock import OrderStockCheckResponse
from app.services import order_service, stock_service

router = APIRouter()

order_readers = RoleChecker(["ADMIN", "SALESMAN", "OWNER", "ACCOUNTANT", "AUDITOR"])
order_creators = RoleChecker(["ADMIN", "SALESMAN"])
admin_only = RoleChecker(["ADMIN"])
stock_checkers = RoleChecker(["ADMIN", "OWNER"])


def _user_has_role(user: User, role_name: str) -> bool:
    return any(r.name.upper() == role_name.upper() for r in user.roles)


@router.get("/")
@router.get("", include_in_schema=False)
async def list_orders(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    customer_id: str | None = Query(default=None),
    salesman_id: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(order_readers),
):
    is_admin_or_exec = any(
        _user_has_role(current_user, r) for r in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR")
    )
    effective_salesman = salesman_id if is_admin_or_exec else current_user.id

    statuses: list[str] | None = None
    single_status: str | None = status_filter
    if status_filter == "PENDING_REVIEW":
        statuses = ["SUBMITTED", "UNDER_REVIEW"]
        single_status = None

    skip = (page - 1) * page_size
    items, total = order_service.get_orders(
        db=db,
        salesman_id=effective_salesman,
        customer_id=customer_id,
        status_filter=single_status,
        statuses=statuses,
        search=search,
        date_from=date_from,
        date_to=date_to,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [order_service.serialize_order(db, o) for o in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=SalesOrderResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=SalesOrderResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_order(
    request: Request,
    payload: SalesOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(order_creators),
):
    is_admin = _user_has_role(current_user, "ADMIN")
    ip = request.client.host if request.client else None
    order = order_service.create_order(
        db=db,
        data=payload,
        salesman_id=current_user.id,
        is_admin=is_admin,
        ip_address=ip,
    )
    return order_service.serialize_order(db, order)


@router.get("/{order_id}", response_model=SalesOrderResponse)
async def get_order(
    order_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(order_readers),
):
    order = order_service.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")

    is_admin_or_exec = any(
        _user_has_role(current_user, r) for r in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR")
    )
    if not is_admin_or_exec and order.salesman_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view this order",
        )
    return order_service.serialize_order(db, order)


@router.put("/{order_id}", response_model=SalesOrderResponse)
async def update_order(
    order_id: str,
    request: Request,
    payload: SalesOrderUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(order_creators),
):
    is_admin = _user_has_role(current_user, "ADMIN")
    ip = request.client.host if request.client else None
    order = order_service.update_order(
        db=db,
        order_id=order_id,
        data=payload,
        actor_id=current_user.id,
        is_admin=is_admin,
        ip_address=ip,
    )
    return order_service.serialize_order(db, order)


@router.post("/{order_id}/submit", response_model=SalesOrderResponse)
async def submit_order(
    order_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(order_creators),
):
    is_admin = _user_has_role(current_user, "ADMIN")
    ip = request.client.host if request.client else None
    order = order_service.submit_order(
        db=db,
        order_id=order_id,
        actor_id=current_user.id,
        is_admin=is_admin,
        ip_address=ip,
    )
    return order_service.serialize_order(db, order)


@router.get("/{order_id}/stock-check", response_model=OrderStockCheckResponse)
async def stock_check(
    order_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(stock_checkers),
):
    order = order_service.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sales order not found")
    return stock_service.check_order_stock(db, order)


@router.post("/{order_id}/approve", response_model=SalesOrderResponse)
async def approve_order(
    order_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    ip = request.client.host if request.client else None
    order = order_service.approve_order(
        db=db,
        order_id=order_id,
        admin_id=current_user.id,
        ip_address=ip,
    )
    return order_service.serialize_order(db, order)


@router.post("/{order_id}/reject", response_model=SalesOrderResponse)
async def reject_order(
    order_id: str,
    request: Request,
    payload: OrderRejectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    ip = request.client.host if request.client else None
    order = order_service.reject_order(
        db=db,
        order_id=order_id,
        admin_id=current_user.id,
        reason=payload.reason,
        ip_address=ip,
    )
    return order_service.serialize_order(db, order)
