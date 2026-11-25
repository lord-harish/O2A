from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.common import StatusUpdate
from app.schemas.customer import CustomerCreate, CustomerResponse, CustomerUpdate
from app.services import audit_service, customer_service, order_service

router = APIRouter()

read_roles = RoleChecker(["ADMIN", "SALESMAN", "ACCOUNTANT", "OWNER", "AUDITOR"])
admin_only = RoleChecker(["ADMIN"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_customers(
    search: str | None = Query(default=None),
    type: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(read_roles),
):
    skip = (page - 1) * page_size
    items, total = customer_service.get_customers(
        db,
        search=search,
        customer_type=type,
        is_active=is_active,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [CustomerResponse.model_validate(c) for c in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_customer(
    request: Request,
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    customer = customer_service.create_customer(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="CUSTOMER",
        entity_id=customer.id,
        new_values={"customer_code": customer.customer_code, "name": customer.name, "type": customer.type},
        ip_address=ip,
    )
    return CustomerResponse.model_validate(customer)


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(read_roles),
):
    customer = customer_service.get_customer(db, customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return CustomerResponse.model_validate(customer)


@router.get("/{customer_id}/sales")
async def get_customer_sales(
    customer_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(read_roles),
):
    is_salesman_only = any(r.name.upper() == "SALESMAN" for r in current_user.roles) and not any(
        r.name.upper() in ("ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR") for r in current_user.roles
    )
    return order_service.get_customer_sales_summary(
        db=db,
        customer_id=customer_id,
        salesman_id=current_user.id if is_salesman_only else None,
    )


@router.put("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: str,
    request: Request,
    payload: CustomerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    existing = customer_service.get_customer(db, customer_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    old_values = {"name": existing.name, "type": existing.type, "city": existing.city}
    customer = customer_service.update_customer(db, customer_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="CUSTOMER",
        entity_id=customer.id,
        old_values=old_values,
        new_values={"name": customer.name, "type": customer.type, "city": customer.city},
        ip_address=ip,
    )
    return CustomerResponse.model_validate(customer)


@router.patch("/{customer_id}/status", response_model=CustomerResponse)
async def update_customer_status(
    customer_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    customer = customer_service.update_customer_status(db, customer_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="ACTIVATE" if payload.is_active else "DEACTIVATE",
        entity_type="CUSTOMER",
        entity_id=customer.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return CustomerResponse.model_validate(customer)
