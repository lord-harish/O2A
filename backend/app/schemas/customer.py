from __future__ import annotations

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, field_validator


class CustomerCreate(BaseModel):
    customer_code: str
    name: str
    type: str
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
    gstin: str | None = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Name is required and cannot be empty")
        return v.strip()

    @field_validator("type")
    @classmethod
    def type_must_be_valid(cls, v: str) -> str:
        allowed = {"RETAILER", "DISTRIBUTOR"}
        if v not in allowed:
            raise ValueError(f"Type must be one of: {', '.join(sorted(allowed))}")
        return v

    @field_validator("gstin")
    @classmethod
    def gstin_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None and v != "":
            pattern = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"
            if not re.match(pattern, v):
                raise ValueError("Invalid GSTIN format")
        return v

    @field_validator("phone")
    @classmethod
    def phone_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None and v != "":
            cleaned = re.sub(r"[\s\-\+]", "", v)
            if not cleaned.isdigit() or len(cleaned) < 10:
                raise ValueError("Invalid phone number")
        return v


class CustomerUpdate(BaseModel):
    name: str
    type: str | None = None
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
    gstin: str | None = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Name is required and cannot be empty")
        return v.strip()

    @field_validator("type")
    @classmethod
    def type_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None:
            allowed = {"RETAILER", "DISTRIBUTOR"}
            if v not in allowed:
                raise ValueError(f"Type must be one of: {', '.join(sorted(allowed))}")
        return v

    @field_validator("gstin")
    @classmethod
    def gstin_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None and v != "":
            pattern = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"
            if not re.match(pattern, v):
                raise ValueError("Invalid GSTIN format")
        return v

    @field_validator("phone")
    @classmethod
    def phone_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None and v != "":
            cleaned = re.sub(r"[\s\-\+]", "", v)
            if not cleaned.isdigit() or len(cleaned) < 10:
                raise ValueError("Invalid phone number")
        return v


class CustomerResponse(BaseModel):
    id: str
    customer_code: str
    name: str
    type: str
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
    gstin: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
