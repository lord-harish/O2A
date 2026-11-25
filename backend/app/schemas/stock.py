from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator


class StockMovementCreate(BaseModel):
    item_type: str = "FINISHED_GOOD"
    item_id: str
    movement_type: str = "OPENING_STOCK"
    quantity: float
    unit: str = "packet"
    source_type: str | None = "OPENING"
    source_id: str | None = None
    notes: str | None = None

    @field_validator("item_type")
    @classmethod
    def valid_item_type(cls, v: str) -> str:
        allowed = {"FINISHED_GOOD", "RAW_MATERIAL", "PACKAGING"}
        if v not in allowed:
            raise ValueError(f"item_type must be one of {sorted(allowed)}")
        return v

    @field_validator("quantity")
    @classmethod
    def non_zero(cls, v: float) -> float:
        if v == 0:
            raise ValueError("Quantity cannot be zero")
        return v


class StockMovementResponse(BaseModel):
    id: str
    item_type: str
    item_id: str
    movement_type: str
    quantity: float
    unit: str
    source_type: str | None = None
    source_id: str | None = None
    notes: str | None = None
    created_by: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FinishedGoodStockSummary(BaseModel):
    product_id: str
    product_code: str
    product_name: str
    pack_size: str | None = None
    on_hand: float
    reserved: float
    available: float


class StockCheckItem(BaseModel):
    product_id: str
    product_code: str
    product_name: str
    on_hand: float
    reserved_by_others: float
    available: float
    requested: float
    shortage: float
    sufficient: bool


class OrderStockCheckResponse(BaseModel):
    order_id: str
    order_number: str
    all_sufficient: bool
    items: list[StockCheckItem]
