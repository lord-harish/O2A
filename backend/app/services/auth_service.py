from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.firebase import sync_firebase_custom_claims
from app.core.security import verify_password
from app.models.user import User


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
            detail="Your Google/Firebase account is not provisioned in O2A. Contact an administrator.",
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
