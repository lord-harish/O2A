from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.firebase import sync_firebase_custom_claims
from app.core.security import get_password_hash, verify_password
from app.models.user import Role, User, UserRole
from app.schemas.auth import RegisterRequest


def _get_or_create_default_role(db: Session, role_name: str = "SALESMAN") -> Role:
    role = db.query(Role).filter(Role.name == role_name).first()
    if role is None:
        role = Role(id=str(uuid4()), name=role_name, description="Sales operations access")
        db.add(role)
        db.flush()
    return role


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    user = (
        db.query(User)
        .options(joinedload(User.roles))
        .filter(User.email == email.strip().lower())
        .first()
    )
    if not user:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def register_local_user(db: Session, data: RegisterRequest) -> User:
    email_lower = data.email.strip().lower()
    if db.query(User).filter(User.email == email_lower).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An account with email '{email_lower}' already exists. Please sign in.",
        )

    default_role = _get_or_create_default_role(db, "SALESMAN")
    user = User(
        id=str(uuid4()),
        name=data.name.strip(),
        email=email_lower,
        phone=data.phone,
        password_hash=get_password_hash(data.password),
        is_active=True,
    )
    db.add(user)
    db.flush()
    db.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=default_role.id))
    db.commit()

    return (
        db.query(User)
        .options(joinedload(User.roles))
        .filter(User.id == user.id)
        .first()
    )  # type: ignore[return-value]


def register_firebase_user(
    db: Session,
    decoded_token: dict[str, Any],
    name: str | None = None,
    phone: str | None = None,
) -> User:
    uid = decoded_token.get("uid") or decoded_token.get("sub")
    email = (decoded_token.get("email") or "").strip().lower()
    if not uid or not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Firebase token must include uid and email",
        )

    if db.query(User).filter((User.firebase_uid == uid) | (User.email == email)).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An account with email '{email}' already exists. Please sign in.",
        )

    display_name = (name or decoded_token.get("name") or email.split("@")[0]).strip()
    default_role = _get_or_create_default_role(db, "SALESMAN")
    user = User(
        id=str(uuid4()),
        name=display_name,
        email=email,
        phone=phone.strip() if phone else None,
        # Unusable local hash placeholder for Firebase-only accounts
        password_hash=get_password_hash(str(uuid4())),
        firebase_uid=uid,
        is_active=True,
    )
    db.add(user)
    db.flush()
    db.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=default_role.id))
    db.commit()

    created = (
        db.query(User)
        .options(joinedload(User.roles))
        .filter(User.id == user.id)
        .first()
    )
    sync_firebase_custom_claims(uid, [default_role.name])
    return created  # type: ignore[return-value]


def resolve_or_link_firebase_user(db: Session, decoded_token: dict[str, Any]) -> User:
    """
    Resolve an O2A user from a verified Firebase ID token.
    Matches by firebase_uid first, or links firebase_uid on first verified login by email.
    """
    uid = decoded_token.get("uid") or decoded_token.get("sub")
    email = (decoded_token.get("email") or "").strip().lower()

    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase token missing subject UID",
        )

    user = (
        db.query(User)
        .options(joinedload(User.roles))
        .filter(User.firebase_uid == uid)
        .first()
    )

    if user is None and email:
        user = (
            db.query(User)
            .options(joinedload(User.roles))
            .filter(User.email == email)
            .first()
        )
        if user is not None:
            if user.firebase_uid and user.firebase_uid != uid:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Firebase account mismatch for this email",
                )
            user.firebase_uid = uid
            db.commit()
            db.refresh(user)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No O2A account found for this email. Please sign up first or contact an administrator.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    sync_firebase_custom_claims(user.firebase_uid, [r.name for r in user.roles])
    return user


def update_last_login(db: Session, user: User) -> None:
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
