from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator


class DispatchItemCreate(BaseModel):
    product_id: str
    quantity: float

    @field_validator("quantity")
    @classmethod
    def qty_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Dispatch quantity must be greater than 0")
        return v


class DispatchCreate(BaseModel):
    invoice_id: str
    dispatch_date: date | None = None
    notes: str | None = None
    post_immediately: bool = True
    items: list[DispatchItemCreate] | None = None


class DispatchItemResponse(BaseModel):
    id: str
    dispatch_id: str
    product_id: str
    product_code: str | None = None
    product_name: str | None = None
    quantity: float

    model_config = ConfigDict(from_attributes=True)


class DispatchResponse(BaseModel):
    id: str
    dispatch_number: str
    invoice_id: str
    invoice_number: str | None = None
    customer_name: str | None = None
    dispatch_date: date
    status: str
    notes: str | None = None
    created_by: str | None = None
    posted_by: str | None = None
    posted_at: datetime | None = None
    created_at: datetime
    items: list[DispatchItemResponse] = []

    model_config = ConfigDict(from_attributes=True)
