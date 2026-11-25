from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, field_validator


VALID_UNITS = ["kg", "g", "L", "ml", "piece", "packet", "carton"]


class RawMaterialCreate(BaseModel):
    material_code: str
    name: str
    description: str | None = None
    category: str | None = None
    base_unit: str
    reorder_level: float

    @field_validator("base_unit")
    @classmethod
    def base_unit_must_be_valid(cls, v: str) -> str:
        if v not in VALID_UNITS:
            raise ValueError(f"Base unit must be one of: {', '.join(VALID_UNITS)}")
        return v

    @field_validator("reorder_level")
    @classmethod
    def reorder_level_must_be_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Reorder level must be >= 0")
        return v


class RawMaterialUpdate(BaseModel):
    name: str
    description: str | None = None
    category: str | None = None
    base_unit: str | None = None
    reorder_level: float | None = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Name is required and cannot be empty")
        return v.strip()

    @field_validator("base_unit")
    @classmethod
    def base_unit_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None and v not in VALID_UNITS:
            raise ValueError(f"Base unit must be one of: {', '.join(VALID_UNITS)}")
        return v

    @field_validator("reorder_level")
    @classmethod
    def reorder_level_must_be_non_negative(cls, v: float | None) -> float | None:
        if v is not None and v < 0:
            raise ValueError("Reorder level must be >= 0")
        return v


class RawMaterialResponse(BaseModel):
    id: str
    material_code: str
    name: str
    description: str | None = None
    category: str | None = None
    base_unit: str
    reorder_level: float
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
