from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator


class InvoiceCreate(BaseModel):
    sales_order_id: str
    invoice_date: date | None = None
    due_date: date | None = None


class InvoiceCancelRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Cancellation reason is required")
        return v.strip()


class InvoiceItemResponse(BaseModel):
    id: str
    invoice_id: str
    product_id: str
    product_code: str | None = None
    description: str
    hsn_code: str | None = None
    quantity: float
    unit: str
    unit_price: float
    discount: float
    taxable_value: float
    gst_rate: float
    cgst_amount: float
    sgst_amount: float
    igst_amount: float
    line_total: float
    dispatched_quantity: float = 0.0
    remaining_quantity: float = 0.0

    model_config = ConfigDict(from_attributes=True)


class InvoiceResponse(BaseModel):
    id: str
    invoice_number: str
    sales_order_id: str
    order_number: str | None = None
    customer_id: str
    customer_name: str | None = None
    customer_gstin: str | None = None
    customer_state: str | None = None
    invoice_date: date
    due_date: date | None = None
    financial_year: str
    place_of_supply: str
    taxable_value: float
    cgst_amount: float
    sgst_amount: float
    igst_amount: float
    total_tax: float
    grand_total: float
    paid_amount: float = 0.0
    credited_amount: float = 0.0
    outstanding_amount: float = 0.0
    payment_status: str = "UNPAID"
    status: str
    share_token: str
    cancellation_reason: str | None = None
    cancelled_at: datetime | None = None
    created_by: str | None = None
    created_at: datetime
    items: list[InvoiceItemResponse] = []

    model_config = ConfigDict(from_attributes=True)
