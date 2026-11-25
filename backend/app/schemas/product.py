from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, field_validator


class ProductCreate(BaseModel):
    product_code: str
    name: str
    description: str | None = None
    category: str | None = None
    pack_size_value: float | None = None
    pack_size_unit: str | None = None
    selling_price: float
    gst_rate: float
    hsn_code: str | None = None

    @field_validator("selling_price")
    @classmethod
    def selling_price_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Selling price must be greater than 0")
        return v

    @field_validator("gst_rate")
    @classmethod
    def gst_rate_must_be_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("GST rate must be >= 0")
        return v


class ProductUpdate(BaseModel):
    name: str
    description: str | None = None
    category: str | None = None
    pack_size_value: float | None = None
    pack_size_unit: str | None = None
    selling_price: float | None = None
    gst_rate: float | None = None
    hsn_code: str | None = None

    @field_validator("selling_price")
    @classmethod
    def selling_price_must_be_positive(cls, v: float | None) -> float | None:
        if v is not None and v <= 0:
            raise ValueError("Selling price must be greater than 0")
        return v

    @field_validator("gst_rate")
    @classmethod
    def gst_rate_must_be_non_negative(cls, v: float | None) -> float | None:
        if v is not None and v < 0:
            raise ValueError("GST rate must be >= 0")
        return v


class ProductResponse(BaseModel):
    id: str
    product_code: str
    name: str
    description: str | None = None
    category: str | None = None
    pack_size: str | None = None
    pack_size_value: float | None = None
    pack_size_unit: str | None = None
    selling_price: float
    gst_rate: float
    hsn_code: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProductPriceCreate(BaseModel):
    price: float
    effective_from: date
    effective_to: date | None = None

    @field_validator("price")
    @classmethod
    def price_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Price must be greater than 0")
        return v


class ProductPriceResponse(BaseModel):
    id: str
    product_id: str
    price: float
    effective_from: date
    effective_to: date | None = None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
