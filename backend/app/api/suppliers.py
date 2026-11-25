from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.common import StatusUpdate
from app.schemas.supplier import SupplierCreate, SupplierResponse, SupplierUpdate
from app.services import audit_service, supplier_service

router = APIRouter()

admin_only = RoleChecker(["ADMIN"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_suppliers(
    search: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(admin_only),
):
    skip = (page - 1) * page_size
    items, total = supplier_service.get_suppliers(
        db,
        search=search,
        is_active=is_active,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [SupplierResponse.model_validate(s) for s in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_supplier(
    request: Request,
    payload: SupplierCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    supplier = supplier_service.create_supplier(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="SUPPLIER",
        entity_id=supplier.id,
        new_values={"supplier_code": supplier.supplier_code, "name": supplier.name},
        ip_address=ip,
    )
    return SupplierResponse.model_validate(supplier)


@router.get("/{supplier_id}", response_model=SupplierResponse)
async def get_supplier(
    supplier_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(admin_only),
):
    supplier = supplier_service.get_supplier(db, supplier_id)
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    return SupplierResponse.model_validate(supplier)


@router.put("/{supplier_id}", response_model=SupplierResponse)
async def update_supplier(
    supplier_id: str,
    request: Request,
    payload: SupplierUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    existing = supplier_service.get_supplier(db, supplier_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    old_values = {"name": existing.name, "city": existing.city}
    supplier = supplier_service.update_supplier(db, supplier_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="SUPPLIER",
        entity_id=supplier.id,
        old_values=old_values,
        new_values={"name": supplier.name, "city": supplier.city},
        ip_address=ip,
    )
    return SupplierResponse.model_validate(supplier)


@router.patch("/{supplier_id}/status", response_model=SupplierResponse)
async def update_supplier_status(
    supplier_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    supplier = supplier_service.update_supplier_status(db, supplier_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="ACTIVATE" if payload.is_active else "DEACTIVATE",
        entity_type="SUPPLIER",
        entity_id=supplier.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return SupplierResponse.model_validate(supplier)
