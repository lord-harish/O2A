from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator

from app.services.unit_service import VALID_UNITS


class PurchaseItemCreate(BaseModel):
    material_type: str = "RAW_MATERIAL"
    material_id: str
    quantity: float
    unit: str
    unit_price: float
    tax_rate: float = 0.0
    batch_number: str | None = None
    expiry_date: date | None = None

    @field_validator("material_type")
    @classmethod
    def valid_material_type(cls, v: str) -> str:
        allowed = {"RAW_MATERIAL", "PACKAGING"}
        if v not in allowed:
            raise ValueError(f"material_type must be one of {sorted(allowed)}")
        return v

    @field_validator("quantity")
    @classmethod
    def qty_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Quantity must be greater than 0")
        return v

    @field_validator("unit")
    @classmethod
    def valid_unit(cls, v: str) -> str:
        if v not in VALID_UNITS:
            raise ValueError(f"Unit must be one of {VALID_UNITS}")
        return v

    @field_validator("unit_price")
    @classmethod
    def price_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Unit price must be greater than 0")
        return v

    @field_validator("tax_rate")
    @classmethod
    def tax_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Tax rate cannot be negative")
        return v


class PurchaseCreate(BaseModel):
    supplier_id: str
    purchase_date: date | None = None
    notes: str | None = None
    post_immediately: bool = False
    items: list[PurchaseItemCreate]

    @field_validator("items")
    @classmethod
    def items_non_empty(cls, v: list[PurchaseItemCreate]) -> list[PurchaseItemCreate]:
        if not v:
            raise ValueError("Purchase must contain at least one item")
        return v


class PurchaseCancelRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Cancellation reason is required")
        return v.strip()


class PurchaseItemResponse(BaseModel):
    id: str
    purchase_id: str
    material_type: str
    material_id: str
    material_code: str | None = None
    material_name: str | None = None
    quantity: float
    unit: str
    unit_price: float
    tax_rate: float
    taxable_amount: float
    tax_amount: float
    total_amount: float
    batch_number: str | None = None
    expiry_date: date | None = None

    model_config = ConfigDict(from_attributes=True)


class PurchaseResponse(BaseModel):
    id: str
    purchase_number: str
    supplier_id: str
    supplier_name: str | None = None
    purchase_date: date
    status: str
    subtotal: float
    tax_amount: float
    total_amount: float
    notes: str | None = None
    created_by: str | None = None
    posted_at: datetime | None = None
    cancellation_reason: str | None = None
    items: list[PurchaseItemResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
