from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator


class SalesOrderItemCreate(BaseModel):
    product_id: str
    quantity: float
    unit_price: float | None = None
    discount: float = 0.0

    @field_validator("quantity")
    @classmethod
    def qty_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Quantity must be greater than 0")
        return v

    @field_validator("discount")
    @classmethod
    def discount_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Discount cannot be negative")
        return v

    @field_validator("unit_price")
    @classmethod
    def unit_price_positive(cls, v: float | None) -> float | None:
        if v is not None and v <= 0:
            raise ValueError("Unit price must be greater than 0")
        return v


class SalesOrderCreate(BaseModel):
    customer_id: str
    order_date: date | None = None
    notes: str | None = None
    submit: bool = False
    items: list[SalesOrderItemCreate]

    @field_validator("items")
    @classmethod
    def items_non_empty(cls, v: list[SalesOrderItemCreate]) -> list[SalesOrderItemCreate]:
        if not v:
            raise ValueError("Order must contain at least one product")
        return v


class SalesOrderUpdate(BaseModel):
    notes: str | None = None
    edit_reason: str | None = None
    items: list[SalesOrderItemCreate]

    @field_validator("items")
    @classmethod
    def items_non_empty(cls, v: list[SalesOrderItemCreate]) -> list[SalesOrderItemCreate]:
        if not v:
            raise ValueError("Order must contain at least one product")
        return v


class OrderRejectRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Rejection reason is required")
        return v.strip()


class SalesOrderItemResponse(BaseModel):
    id: str
    sales_order_id: str
    product_id: str
    product_code: str | None = None
    product_name: str | None = None
    pack_size: str | None = None
    hsn_code: str | None = None
    quantity: float
    unit_price: float
    discount: float
    taxable_value: float
    gst_rate: float
    cgst_amount: float
    sgst_amount: float
    igst_amount: float
    line_total: float

    model_config = ConfigDict(from_attributes=True)


class SalesOrderResponse(BaseModel):
    id: str
    order_number: str
    customer_id: str
    customer_name: str | None = None
    customer_code: str | None = None
    customer_state: str | None = None
    customer_gstin: str | None = None
    salesman_id: str
    salesman_name: str | None = None
    order_date: date
    status: str
    notes: str | None = None
    subtotal: float
    discount_total: float
    taxable_value: float
    cgst_amount: float
    sgst_amount: float
    igst_amount: float
    grand_total: float
    submitted_at: datetime | None = None
    approved_at: datetime | None = None
    approved_by: str | None = None
    rejected_at: datetime | None = None
    rejected_by: str | None = None
    rejection_reason: str | None = None
    invoice_id: str | None = None
    invoice_number: str | None = None
    items: list[SalesOrderItemResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
