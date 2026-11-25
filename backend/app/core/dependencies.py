from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.firebase import verify_firebase_id_token
from app.core.security import decode_access_token
from app.models.user import User
from app.services.auth_service import resolve_or_link_firebase_user

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def _is_firebase_token(token: str) -> bool:
    try:
        header = jwt.get_unverified_header(token)
        return header.get("alg") == "RS256" and bool(header.get("kid"))
    except JWTError:
        return False


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if _is_firebase_token(token):
        try:
            decoded = verify_firebase_id_token(token)
        except Exception:
            raise credentials_exception
        return resolve_or_link_firebase_user(db, decoded)

    try:
        payload = decode_access_token(token)
        user_id: str | None = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = (
        db.query(User)
        .options(joinedload(User.roles))
        .filter(User.id == user_id)
        .first()
    )
    if user is None:
        raise credentials_exception
    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account",
        )
    return current_user


class RoleChecker:
    def __init__(self, allowed_roles: list[str]):
        self.allowed_roles = {role.upper() for role in allowed_roles}

    def __call__(self, current_user: User = Depends(get_current_active_user)) -> User:
        user_roles = {role.name.upper() for role in current_user.roles}
        if not (user_roles & self.allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action",
            )
        return current_user
