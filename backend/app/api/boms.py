from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.bom import BOMCreate, BOMResponse, BOMUpdate
from app.schemas.common import StatusUpdate
from app.services import audit_service, bom_service

router = APIRouter()

prod_access = RoleChecker(["ADMIN", "PRODUCTION"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_boms(
    search: str | None = Query(default=None),
    product_id: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_access),
):
    skip = (page - 1) * page_size
    items, total = bom_service.get_boms(
        db,
        search=search,
        product_id=product_id,
        is_active=is_active,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [bom_service.serialize_bom(db, b) for b in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=BOMResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=BOMResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_bom(
    request: Request,
    payload: BOMCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    bom = bom_service.create_bom(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="BOM_CREATED",
        entity_type="BOM",
        entity_id=bom.id,
        new_values={"bom_code": bom.bom_code, "product_id": bom.product_id, "version": bom.version},
        ip_address=ip,
    )
    return bom_service.serialize_bom(db, bom)


@router.get("/{bom_id}", response_model=BOMResponse)
async def get_bom(
    bom_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_access),
):
    bom = bom_service.get_bom(db, bom_id)
    if not bom:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="BOM not found")
    return bom_service.serialize_bom(db, bom)


@router.put("/{bom_id}", response_model=BOMResponse)
async def update_bom(
    bom_id: str,
    request: Request,
    payload: BOMUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    existing = bom_service.get_bom(db, bom_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="BOM not found")
    old_values = {
        "batch_size": str(existing.batch_size),
        "expected_output": str(existing.expected_output),
    }
    bom = bom_service.update_bom(db, bom_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="BOM_UPDATED",
        entity_type="BOM",
        entity_id=bom.id,
        old_values=old_values,
        new_values={
            "batch_size": str(bom.batch_size),
            "expected_output": str(bom.expected_output),
        },
        ip_address=ip,
    )
    return bom_service.serialize_bom(db, bom)


@router.patch("/{bom_id}/status", response_model=BOMResponse)
async def update_bom_status(
    bom_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    bom = bom_service.update_bom_status(db, bom_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="BOM_ACTIVATED" if payload.is_active else "BOM_DEACTIVATED",
        entity_type="BOM",
        entity_id=bom.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return bom_service.serialize_bom(db, bom)


@router.post("/{bom_id}/activate", response_model=BOMResponse)
async def activate_bom(
    bom_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    bom = bom_service.update_bom_status(db, bom_id, True)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="BOM_ACTIVATED",
        entity_type="BOM",
        entity_id=bom.id,
        new_values={"is_active": True},
        ip_address=ip,
    )
    return bom_service.serialize_bom(db, bom)


@router.post("/{bom_id}/deactivate", response_model=BOMResponse)
async def deactivate_bom(
    bom_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    bom = bom_service.update_bom_status(db, bom_id, False)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="BOM_DEACTIVATED",
        entity_type="BOM",
        entity_id=bom.id,
        new_values={"is_active": False},
        ip_address=ip,
    )
    return bom_service.serialize_bom(db, bom)


@router.post("/{bom_id}/version", response_model=BOMResponse, status_code=status.HTTP_201_CREATED)
async def create_bom_version(
    bom_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    new_bom = bom_service.create_bom_version(db, bom_id)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="BOM_CREATED",
        entity_type="BOM",
        entity_id=new_bom.id,
        new_values={
            "bom_code": new_bom.bom_code,
            "product_id": new_bom.product_id,
            "version": new_bom.version,
        },
        ip_address=ip,
    )
    return bom_service.serialize_bom(db, new_bom)
