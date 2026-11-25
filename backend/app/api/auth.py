from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_active_user
from app.core.firebase import verify_firebase_id_token
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.auth import (
    FirebaseLoginRequest,
    FirebaseRegisterRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from app.schemas.common import MessageResponse
from app.services import audit_service, auth_service

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def login(
    request: Request,
    payload: LoginRequest,
    db: Session = Depends(get_db),
):
    user = auth_service.authenticate_user(db, payload.email, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    auth_service.update_last_login(db, user)
    role_names = [role.name for role in user.roles]
    token = create_access_token({"sub": user.id, "roles": role_names})

    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=user.id,
        action="LOGIN",
        entity_type="USER",
        entity_id=user.id,
        new_values={"email": user.email, "provider": "local"},
        ip_address=ip,
    )

    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    request: Request,
    payload: RegisterRequest,
    db: Session = Depends(get_db),
):
    user = auth_service.register_local_user(db, payload)
    auth_service.update_last_login(db, user)
    role_names = [role.name for role in user.roles]
    token = create_access_token({"sub": user.id, "roles": role_names})

    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=user.id,
        action="CREATE",
        entity_type="USER",
        entity_id=user.id,
        new_values={"email": user.email, "roles": role_names, "provider": "local_signup"},
        ip_address=ip,
    )

    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


@router.post("/firebase", response_model=TokenResponse)
async def firebase_login(
    request: Request,
    payload: FirebaseLoginRequest,
    db: Session = Depends(get_db),
):
    try:
        decoded = verify_firebase_id_token(payload.id_token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token",
        )

    user = auth_service.resolve_or_link_firebase_user(db, decoded)
    auth_service.update_last_login(db, user)

    ip = request.client.host if request.client else None
    sign_in_provider = (decoded.get("firebase") or {}).get("sign_in_provider", "firebase")
    audit_service.log_action(
        db=db,
        user_id=user.id,
        action="LOGIN",
        entity_type="USER",
        entity_id=user.id,
        new_values={
            "email": user.email,
            "firebase_uid": user.firebase_uid,
            "provider": sign_in_provider,
        },
        ip_address=ip,
    )

    return TokenResponse(
        access_token=payload.id_token,
        user=UserResponse.model_validate(user),
    )


@router.post("/firebase/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def firebase_register(
    request: Request,
    payload: FirebaseRegisterRequest,
    db: Session = Depends(get_db),
):
    try:
        decoded = verify_firebase_id_token(payload.id_token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token",
        )

    user = auth_service.register_firebase_user(
        db,
        decoded,
        name=payload.name,
        phone=payload.phone,
    )
    auth_service.update_last_login(db, user)

    ip = request.client.host if request.client else None
    sign_in_provider = (decoded.get("firebase") or {}).get("sign_in_provider", "firebase")
    audit_service.log_action(
        db=db,
        user_id=user.id,
        action="CREATE",
        entity_type="USER",
        entity_id=user.id,
        new_values={
            "email": user.email,
            "firebase_uid": user.firebase_uid,
            "roles": [r.name for r in user.roles],
            "provider": f"{sign_in_provider}_signup",
        },
        ip_address=ip,
    )

    return TokenResponse(
        access_token=payload.id_token,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_active_user)):
    return UserResponse.model_validate(current_user)


@router.post("/logout", response_model=MessageResponse)
async def logout(
    request: Request,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="LOGOUT",
        entity_type="USER",
        entity_id=current_user.id,
        ip_address=ip,
    )
    return MessageResponse(message="Logged out successfully")
