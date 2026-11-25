from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.common import StatusUpdate
from app.schemas.user import RoleResponse, UserCreate, UserDetailResponse, UserUpdate
from app.services import audit_service, user_service

router = APIRouter()

admin_only = RoleChecker(["ADMIN"])


@router.get("/roles", response_model=list[RoleResponse])
async def list_roles(
    db: Session = Depends(get_db),
    _current_user: User = Depends(admin_only),
):
    return user_service.get_roles(db)


@router.get("/")
@router.get("", include_in_schema=False)
async def list_users(
    search: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(admin_only),
):
    skip = (page - 1) * page_size
    items, total = user_service.get_users(db, search=search, is_active=is_active, skip=skip, limit=page_size)
    return {
        "items": [UserDetailResponse.model_validate(u) for u in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=UserDetailResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=UserDetailResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_user(
    request: Request,
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    user = user_service.create_user(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="USER",
        entity_id=user.id,
        new_values={"email": user.email, "name": user.name, "roles": payload.roles},
        ip_address=ip,
    )
    return UserDetailResponse.model_validate(user)


@router.get("/{user_id}", response_model=UserDetailResponse)
async def get_user(
    user_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(admin_only),
):
    user = user_service.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserDetailResponse.model_validate(user)


@router.put("/{user_id}", response_model=UserDetailResponse)
async def update_user(
    user_id: str,
    request: Request,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    existing = user_service.get_user(db, user_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    old_values = {"name": existing.name, "phone": existing.phone, "roles": [r.name for r in existing.roles]}
    user = user_service.update_user(db, user_id, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="USER",
        entity_id=user.id,
        old_values=old_values,
        new_values={"name": user.name, "phone": user.phone, "roles": [r.name for r in user.roles]},
        ip_address=ip,
    )
    return UserDetailResponse.model_validate(user)


@router.patch("/{user_id}/status", response_model=UserDetailResponse)
async def update_user_status(
    user_id: str,
    request: Request,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    user = user_service.update_user_status(db, user_id, payload.is_active)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="ACTIVATE" if payload.is_active else "DEACTIVATE",
        entity_type="USER",
        entity_id=user.id,
        new_values={"is_active": payload.is_active},
        ip_address=ip,
    )
    return UserDetailResponse.model_validate(user)
