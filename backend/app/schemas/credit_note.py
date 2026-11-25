from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator

VALID_CREDIT_TYPES = {"FINANCIAL", "SALES_RETURN"}


class CreditNoteCreate(BaseModel):
    invoice_id: str
    credit_note_date: date | None = None
    credit_type: str = "FINANCIAL"
    reason: str
    taxable_amount: float | None = None  # If None, credit full remaining invoice taxable/total
    restock_items: bool = False
    post_immediately: bool = True

    @field_validator("credit_type")
    @classmethod
    def valid_type(cls, v: str) -> str:
        val = v.strip().upper()
        if val not in VALID_CREDIT_TYPES:
            raise ValueError(f"credit_type must be one of {sorted(VALID_CREDIT_TYPES)}")
        return val

    @field_validator("reason")
    @classmethod
    def reason_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Reason is required")
        return v.strip()

    @field_validator("taxable_amount")
    @classmethod
    def taxable_positive(cls, v: float | None) -> float | None:
        if v is not None and v <= 0:
            raise ValueError("Taxable amount must be greater than 0")
        return v


class CreditNoteCancelRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Cancellation reason is required")
        return v.strip()


class CreditNoteResponse(BaseModel):
    id: str
    credit_note_number: str
    invoice_id: str
    invoice_number: str | None = None
    customer_id: str | None = None
    customer_name: str | None = None
    credit_note_date: date
    credit_type: str
    reason: str
    taxable_amount: float
    cgst_amount: float
    sgst_amount: float
    igst_amount: float
    total_amount: float
    restock_items: bool
    status: str
    posted_at: datetime | None = None
    created_by: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
