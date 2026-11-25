from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.common import StatusUpdate
from app.schemas.product import (
    ProductCreate,
    ProductPriceCreate,
    ProductPriceResponse,
    ProductResponse,
    ProductUpdate,
)
from app.services import audit_service, product_service

router = APIRouter()

read_roles = RoleChecker(["ADMIN", "PRODUCTION", "SALESMAN", "ACCOUNTANT", "OWNER", "AUDITOR"])
admin_only = RoleChecker(["ADMIN"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_products(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(read_roles),
):
    skip = (page - 1) * page_size
    items, total = product_service.get_products(
        db,
        search=search,
        category=category,
        is_active=is_active,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [ProductResponse.model_validate(p) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_product(
    request: Request,
    payload: ProductCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    product = product_service.create_product(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="PRODUCT",
        entity_id=product.id,
        new_values={
            "product_code": product.product_code,
            "name": product.name,
            "selling_price": str(product.selling_price),
        },
        ip_address=ip,
    )
    return ProductResponse.model_validate(product)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(
    product_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(read_roles),
):
    product = product_service.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return ProductResponse.model_validate(product)


@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: str,
    request: Request,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    existing = product_service.get_product(db, product_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    old_values = {"name": existing.name, "selling_price": str(existing.selling_price)}
    product = product_service.update_product(db, product_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="PRODUCT",
        entity_id=product.id,
        old_values=old_values,
        new_values={"name": product.name, "selling_price": str(product.selling_price)},
        ip_address=ip,
    )
    return ProductResponse.model_validate(product)


@router.patch("/{product_id}/status", response_model=ProductResponse)
async def update_product_status(
    product_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    product = product_service.update_product_status(db, product_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="ACTIVATE" if payload.is_active else "DEACTIVATE",
        entity_type="PRODUCT",
        entity_id=product.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return ProductResponse.model_validate(product)


@router.get("/{product_id}/prices", response_model=list[ProductPriceResponse])
async def list_product_prices(
    product_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(read_roles),
):
    prices = product_service.get_product_prices(db, product_id)
    return [ProductPriceResponse.model_validate(p) for p in prices]


@router.post("/{product_id}/prices", response_model=ProductPriceResponse, status_code=status.HTTP_201_CREATED)
async def create_product_price(
    product_id: str,
    request: Request,
    payload: ProductPriceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    price_entry = product_service.create_product_price(db, product_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="PRODUCT_PRICE",
        entity_id=price_entry.id,
        new_values={"product_id": product_id, "price": str(price_entry.price)},
        ip_address=ip,
    )
    return ProductPriceResponse.model_validate(price_entry)
