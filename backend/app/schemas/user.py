from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, field_validator


VALID_ROLES = {"ADMIN", "SALESMAN", "PRODUCTION", "ACCOUNTANT", "OWNER", "AUDITOR"}


class RoleResponse(BaseModel):
    id: str
    name: str
    description: str | None = None

    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str | None = None
    password: str
    roles: list[str]

    @field_validator("name")
    @classmethod
    def name_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Name is required")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_min_len(cls, v: str) -> str:
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters")
        return v

    @field_validator("roles")
    @classmethod
    def roles_must_be_valid(cls, v: list[str]) -> list[str]:
        if not v:
            raise ValueError("At least one role is required")
        normalized = [r.upper() for r in v]
        invalid = [r for r in normalized if r not in VALID_ROLES]
        if invalid:
            raise ValueError(f"Invalid roles: {', '.join(invalid)}")
        return normalized


class UserUpdate(BaseModel):
    name: str
    phone: str | None = None
    roles: list[str] | None = None

    @field_validator("name")
    @classmethod
    def name_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Name is required")
        return v.strip()

    @field_validator("roles")
    @classmethod
    def roles_must_be_valid(cls, v: list[str] | None) -> list[str] | None:
        if v is not None:
            if not v:
                raise ValueError("At least one role is required")
            normalized = [r.upper() for r in v]
            invalid = [r for r in normalized if r not in VALID_ROLES]
            if invalid:
                raise ValueError(f"Invalid roles: {', '.join(invalid)}")
            return normalized
        return v


class UserDetailResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str | None = None
    firebase_uid: str | None = None
    roles: list[str] = []
    is_active: bool
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("roles", mode="before")
    @classmethod
    def extract_role_names(cls, v):
        if v and len(v) > 0:
            first = v[0] if not isinstance(v, str) else v
            if hasattr(first, "name"):
                return [role.name for role in v]
        return v
