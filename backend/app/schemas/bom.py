from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, field_validator

from app.services.unit_service import VALID_UNITS


class BOMItemCreate(BaseModel):
    material_type: str
    material_id: str
    quantity: float
    unit: str

    @field_validator("material_type")
    @classmethod
    def material_type_must_be_valid(cls, v: str) -> str:
        allowed = {"RAW_MATERIAL", "PACKAGING"}
        if v not in allowed:
            raise ValueError(f"Material type must be one of: {', '.join(sorted(allowed))}")
        return v

    @field_validator("quantity")
    @classmethod
    def quantity_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Quantity must be greater than 0")
        return v

    @field_validator("unit")
    @classmethod
    def unit_must_be_valid(cls, v: str) -> str:
        if v not in VALID_UNITS:
            raise ValueError(f"Unit must be one of: {', '.join(VALID_UNITS)}")
        return v


class BOMItemResponse(BaseModel):
    id: str
    bom_id: str
    material_type: str
    material_id: str
    material_name: str | None = None
    quantity: float
    unit: str

    model_config = ConfigDict(from_attributes=True)


class BOMCreate(BaseModel):
    bom_code: str
    product_id: str
    batch_size: float
    batch_unit: str
    expected_output: float
    output_unit: str
    items: list[BOMItemCreate]

    @field_validator("bom_code", "product_id")
    @classmethod
    def required_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Field cannot be empty")
        return v.strip()

    @field_validator("batch_size")
    @classmethod
    def batch_size_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Batch size must be greater than 0")
        return v

    @field_validator("expected_output")
    @classmethod
    def expected_output_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Expected output must be greater than 0")
        return v

    @field_validator("batch_unit", "output_unit")
    @classmethod
    def unit_must_be_valid(cls, v: str) -> str:
        if v not in VALID_UNITS:
            raise ValueError(f"Unit must be one of: {', '.join(VALID_UNITS)}")
        return v

    @field_validator("items")
    @classmethod
    def items_must_not_be_empty(cls, v: list[BOMItemCreate]) -> list[BOMItemCreate]:
        if not v or len(v) == 0:
            raise ValueError("BOM must have at least one item")
        return v


class BOMUpdate(BaseModel):
    batch_size: float | None = None
    batch_unit: str | None = None
    expected_output: float | None = None
    output_unit: str | None = None
    items: list[BOMItemCreate] | None = None

    @field_validator("batch_size")
    @classmethod
    def batch_size_must_be_positive(cls, v: float | None) -> float | None:
        if v is not None and v <= 0:
            raise ValueError("Batch size must be greater than 0")
        return v

    @field_validator("expected_output")
    @classmethod
    def expected_output_must_be_positive(cls, v: float | None) -> float | None:
        if v is not None and v <= 0:
            raise ValueError("Expected output must be greater than 0")
        return v

    @field_validator("batch_unit", "output_unit")
    @classmethod
    def unit_must_be_valid(cls, v: str | None) -> str | None:
        if v is not None and v not in VALID_UNITS:
            raise ValueError(f"Unit must be one of: {', '.join(VALID_UNITS)}")
        return v

    @field_validator("items")
    @classmethod
    def items_must_not_be_empty(cls, v: list[BOMItemCreate] | None) -> list[BOMItemCreate] | None:
        if v is not None and len(v) == 0:
            raise ValueError("BOM must have at least one item")
        return v


class BOMResponse(BaseModel):
    id: str
    bom_code: str
    product_id: str
    product_name: str | None = None
    batch_size: float
    batch_unit: str
    expected_output: float
    output_unit: str
    version: int
    is_active: bool
    items: list[BOMItemResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
