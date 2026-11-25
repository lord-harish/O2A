from __future__ import annotations

from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.firebase import (
    create_firebase_user_if_configured,
    sync_firebase_custom_claims,
    sync_firebase_user_status,
)
from app.core.security import get_password_hash
from app.models.user import Role, User, UserRole
from app.schemas.user import UserCreate, UserUpdate


def get_roles(db: Session) -> list[Role]:
    return db.query(Role).order_by(Role.name.asc()).all()


def get_users(
    db: Session,
    search: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[User], int]:
    query = db.query(User).options(joinedload(User.roles))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.name.ilike(term),
                User.email.ilike(term),
                User.phone.ilike(term),
            )
        )
    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    total = query.count()
    items = query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_user(db: Session, user_id: str) -> User | None:
    return (
        db.query(User)
        .options(joinedload(User.roles))
        .filter(User.id == user_id)
        .first()
    )


def create_user(db: Session, data: UserCreate) -> User:
    email_lower = data.email.strip().lower()
    existing = db.query(User).filter(User.email == email_lower).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"User with email '{email_lower}' already exists",
        )

    role_records = db.query(Role).filter(Role.name.in_(data.roles)).all()
    if len(role_records) != len(set(data.roles)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more specified roles do not exist",
        )

    fb_uid = create_firebase_user_if_configured(
        email=email_lower,
        password=data.password,
        display_name=data.name,
        roles=data.roles,
    )

    user = User(
        id=str(uuid4()),
        name=data.name,
        email=email_lower,
        phone=data.phone,
        password_hash=get_password_hash(data.password),
        firebase_uid=fb_uid,
        is_active=True,
    )
    db.add(user)
    db.flush()

    for role in role_records:
        db.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=role.id))

    db.commit()
    return get_user(db, user.id)  # type: ignore[return-value]


def update_user(db: Session, user_id: str, data: UserUpdate) -> User:
    user = get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.name = data.name
    if data.phone is not None:
        user.phone = data.phone

    if data.roles is not None:
        role_records = db.query(Role).filter(Role.name.in_(data.roles)).all()
        if len(role_records) != len(set(data.roles)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="One or more specified roles do not exist",
            )
        db.query(UserRole).filter(UserRole.user_id == user.id).delete()
        for role in role_records:
            db.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=role.id))
        sync_firebase_custom_claims(user.firebase_uid, data.roles)

    db.commit()
    return get_user(db, user.id)  # type: ignore[return-value]


def update_user_status(db: Session, user_id: str, is_active: bool) -> User:
    user = get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.is_active = is_active
    sync_firebase_user_status(user.firebase_uid, is_active)
    db.commit()
    return get_user(db, user.id)  # type: ignore[return-value]
