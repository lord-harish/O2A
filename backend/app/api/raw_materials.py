from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.common import StatusUpdate
from app.schemas.raw_material import RawMaterialCreate, RawMaterialResponse, RawMaterialUpdate
from app.services import audit_service, raw_material_service

router = APIRouter()

prod_access = RoleChecker(["ADMIN", "PRODUCTION"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_raw_materials(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_access),
):
    skip = (page - 1) * page_size
    items, total = raw_material_service.get_raw_materials(
        db,
        search=search,
        category=category,
        is_active=is_active,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [RawMaterialResponse.model_validate(rm) for rm in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=RawMaterialResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=RawMaterialResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_raw_material(
    request: Request,
    payload: RawMaterialCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    material = raw_material_service.create_raw_material(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="RAW_MATERIAL",
        entity_id=material.id,
        new_values={"material_code": material.material_code, "name": material.name},
        ip_address=ip,
    )
    return RawMaterialResponse.model_validate(material)


@router.get("/{material_id}", response_model=RawMaterialResponse)
async def get_raw_material(
    material_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_access),
):
    material = raw_material_service.get_raw_material(db, material_id)
    if not material:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Raw material not found")
    return RawMaterialResponse.model_validate(material)


@router.put("/{material_id}", response_model=RawMaterialResponse)
async def update_raw_material(
    material_id: str,
    request: Request,
    payload: RawMaterialUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    existing = raw_material_service.get_raw_material(db, material_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Raw material not found")
    old_values = {"name": existing.name, "base_unit": existing.base_unit}
    material = raw_material_service.update_raw_material(db, material_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="RAW_MATERIAL",
        entity_id=material.id,
        old_values=old_values,
        new_values={"name": material.name, "base_unit": material.base_unit},
        ip_address=ip,
    )
    return RawMaterialResponse.model_validate(material)


@router.patch("/{material_id}/status", response_model=RawMaterialResponse)
async def update_raw_material_status(
    material_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_access),
):
    material = raw_material_service.update_raw_material_status(db, material_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="ACTIVATE" if payload.is_active else "DEACTIVATE",
        entity_type="RAW_MATERIAL",
        entity_id=material.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return RawMaterialResponse.model_validate(material)
