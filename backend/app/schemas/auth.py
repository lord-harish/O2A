from __future__ import annotations

import re
from pydantic import BaseModel, ConfigDict, EmailStr, field_validator


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    phone: str | None = None
    password: str

    @field_validator("name")
    @classmethod
    def name_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Full name is required")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_min_len(cls, v: str) -> str:
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters")
        return v

    @field_validator("phone")
    @classmethod
    def phone_valid(cls, v: str | None) -> str | None:
        if v is not None and v.strip() != "":
            cleaned = re.sub(r"[\s\-\+\(\)]", "", v)
            if not cleaned.isdigit() or len(cleaned) < 10:
                raise ValueError("Enter a valid phone number")
            return v.strip()
        return None


class FirebaseLoginRequest(BaseModel):
    id_token: str

    @field_validator("id_token")
    @classmethod
    def token_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Firebase ID token is required")
        return v.strip()


class FirebaseRegisterRequest(BaseModel):
    id_token: str
    name: str | None = None
    phone: str | None = None

    @field_validator("id_token")
    @classmethod
    def token_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Firebase ID token is required")
        return v.strip()


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str | None = None
    firebase_uid: str | None = None
    roles: list[str] = []
    is_active: bool

    model_config = ConfigDict(from_attributes=True)

    @field_validator("roles", mode="before")
    @classmethod
    def extract_role_names(cls, v):
        """Extract role name strings from Role ORM objects."""
        if v and len(v) > 0:
            first = v[0] if not isinstance(v, str) else v
            if hasattr(first, "name"):
                return [role.name for role in v]
        return v


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
