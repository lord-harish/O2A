from __future__ import annotations

import re
from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator


class CompanySettingsUpdate(BaseModel):
    company_name: str
    company_address: str | None = None
    company_state: str
    company_state_code: str | None = None
    company_gstin: str | None = None
    invoice_prefix: str = "INV"
    financial_year: str = "2026-27"
    production_variance_tolerance: float = 3.0
    default_payment_terms_days: int = 30

    @field_validator("default_payment_terms_days")
    @classmethod
    def terms_non_negative(cls, v: int) -> int:
        if v < 0 or v > 365:
            raise ValueError("Payment terms days must be between 0 and 365")
        return v

    @field_validator("production_variance_tolerance")
    @classmethod
    def tolerance_non_negative(cls, v: float) -> float:
        if v < 0 or v > 100:
            raise ValueError("Variance tolerance must be between 0 and 100")
        return v

    @field_validator("company_name", "company_state", "invoice_prefix", "financial_year")
    @classmethod
    def non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Field cannot be empty")
        return v.strip()

    @field_validator("company_gstin")
    @classmethod
    def valid_gstin(cls, v: str | None) -> str | None:
        if v is not None and v.strip() != "":
            val = v.strip().upper()
            pattern = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"
            if not re.match(pattern, val):
                raise ValueError("Invalid GSTIN format")
            return val
        return None


class CompanySettingsResponse(BaseModel):
    id: str
    company_name: str
    company_address: str | None = None
    company_state: str
    company_state_code: str | None = None
    company_gstin: str | None = None
    invoice_prefix: str
    financial_year: str
    production_variance_tolerance: float = 3.0
    default_payment_terms_days: int = 30
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
