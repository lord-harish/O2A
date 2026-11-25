from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator

VALID_PAYMENT_METHODS = {"CASH", "BANK_TRANSFER", "UPI", "CHEQUE", "CARD", "OTHER"}


class PaymentAllocationInput(BaseModel):
    invoice_id: str
    allocated_amount: float

    @field_validator("allocated_amount")
    @classmethod
    def amount_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Allocated amount must be greater than 0")
        return v


class PaymentCreate(BaseModel):
    customer_id: str
    payment_date: date | None = None
    amount: float
    payment_method: str = "BANK_TRANSFER"
    reference_number: str | None = None
    bank_cash_account: str | None = None
    notes: str | None = None
    post_immediately: bool = True
    allocations: list[PaymentAllocationInput] = []

    @field_validator("amount")
    @classmethod
    def amount_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Payment amount must be greater than 0")
        return v

    @field_validator("payment_method")
    @classmethod
    def valid_method(cls, v: str) -> str:
        val = v.strip().upper()
        if val not in VALID_PAYMENT_METHODS:
            raise ValueError(f"payment_method must be one of {sorted(VALID_PAYMENT_METHODS)}")
        return val


class PaymentAllocateRequest(BaseModel):
    allocations: list[PaymentAllocationInput]

    @field_validator("allocations")
    @classmethod
    def non_empty(cls, v: list[PaymentAllocationInput]) -> list[PaymentAllocationInput]:
        if not v:
            raise ValueError("At least one allocation is required")
        return v


class PaymentCancelRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Cancellation reason is required")
        return v.strip()


class PaymentAllocationResponse(BaseModel):
    id: str
    payment_id: str
    invoice_id: str
    invoice_number: str | None = None
    invoice_date: date | None = None
    invoice_total: float = 0.0
    allocated_amount: float
    allocated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PaymentResponse(BaseModel):
    id: str
    payment_number: str
    customer_id: str
    customer_code: str | None = None
    customer_name: str | None = None
    payment_date: date
    amount: float
    allocated_amount: float = 0.0
    unallocated_amount: float = 0.0
    payment_method: str
    reference_number: str | None = None
    bank_cash_account: str | None = None
    notes: str | None = None
    status: str
    reversal_of_id: str | None = None
    posted_at: datetime | None = None
    cancellation_reason: str | None = None
    cancelled_at: datetime | None = None
    created_by: str | None = None
    allocations: list[PaymentAllocationResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
