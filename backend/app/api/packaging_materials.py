from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.common import StatusUpdate
from app.schemas.packaging_material import (
    PackagingMaterialCreate,
    PackagingMaterialResponse,
    PackagingMaterialUpdate,
)
from app.services import audit_service, packaging_material_service

router = APIRouter()

prod_access = RoleChecker(["ADMIN", "PRODUCTION"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_packaging_materials(
    search: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_access),
):
    skip = (page - 1) * page_size
    items, total = packaging_material_service.get_packaging_materials(
        db,
        search=search,
        is_active=is_active,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [PackagingMaterialResponse.model_validate(pm) for pm in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=PackagingMaterialResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=PackagingMaterialResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_packaging_material(
    request: Request,
    payload: PackagingMaterialCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    material = packaging_material_service.create_packaging_material(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="PACKAGING_MATERIAL",
        entity_id=material.id,
        new_values={"material_code": material.material_code, "name": material.name},
        ip_address=ip,
    )
    return PackagingMaterialResponse.model_validate(material)


@router.get("/{material_id}", response_model=PackagingMaterialResponse)
async def get_packaging_material(
    material_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_access),
):
    material = packaging_material_service.get_packaging_material(db, material_id)
    if not material:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Packaging material not found")
    return PackagingMaterialResponse.model_validate(material)


@router.put("/{material_id}", response_model=PackagingMaterialResponse)
async def update_packaging_material(
    material_id: str,
    request: Request,
    payload: PackagingMaterialUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    existing = packaging_material_service.get_packaging_material(db, material_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Packaging material not found")
    old_values = {"name": existing.name, "base_unit": existing.base_unit}
    material = packaging_material_service.update_packaging_material(db, material_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="PACKAGING_MATERIAL",
        entity_id=material.id,
        old_values=old_values,
        new_values={"name": material.name, "base_unit": material.base_unit},
        ip_address=ip,
    )
    return PackagingMaterialResponse.model_validate(material)


@router.patch("/{material_id}/status", response_model=PackagingMaterialResponse)
async def update_packaging_material_status(
    material_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    material = packaging_material_service.update_packaging_material_status(db, material_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="ACTIVATE" if payload.is_active else "DEACTIVATE",
        entity_type="PACKAGING_MATERIAL",
        entity_id=material.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return PackagingMaterialResponse.model_validate(material)
