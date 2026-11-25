from __future__ import annotations

from pydantic import BaseModel, ConfigDict, field_validator


class LoginRequest(BaseModel):
    email: str
    password: str


class FirebaseLoginRequest(BaseModel):
    id_token: str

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
