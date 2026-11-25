from __future__ import annotations

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, field_validator

from app.services.unit_service import VALID_UNITS


class ProductionConsumptionInput(BaseModel):
    material_type: str
    material_id: str
    actual_quantity: float
    damaged_quantity: float = 0.0
    unit: str
    wastage_reason: str | None = None

    @field_validator("material_type")
    @classmethod
    def valid_type(cls, v: str) -> str:
        if v not in {"RAW_MATERIAL", "PACKAGING"}:
            raise ValueError("material_type must be RAW_MATERIAL or PACKAGING")
        return v

    @field_validator("actual_quantity")
    @classmethod
    def actual_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Actual quantity cannot be negative")
        return v

    @field_validator("damaged_quantity")
    @classmethod
    def damaged_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Damaged quantity cannot be negative")
        return v

    @field_validator("unit")
    @classmethod
    def valid_unit(cls, v: str) -> str:
        if v not in VALID_UNITS:
            raise ValueError(f"Unit must be one of {VALID_UNITS}")
        return v


class ProductionRunCreate(BaseModel):
    product_id: str
    bom_id: str
    production_date: date | None = None
    batch_count: float
    actual_good_output: float = 0.0
    wastage_output: float = 0.0
    notes: str | None = None
    labour_cost: float = 0.0
    gas_cost: float = 0.0
    power_cost: float = 0.0
    other_overhead: float = 0.0
    consumptions: list[ProductionConsumptionInput] | None = None

    @field_validator("batch_count")
    @classmethod
    def batch_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Batch count must be greater than 0")
        return v

    @field_validator("actual_good_output", "wastage_output", "labour_cost", "gas_cost", "power_cost", "other_overhead")
    @classmethod
    def non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Value cannot be negative")
        return v


class ProductionRunUpdate(BaseModel):
    batch_count: float | None = None
    actual_good_output: float | None = None
    wastage_output: float | None = None
    notes: str | None = None
    labour_cost: float | None = None
    gas_cost: float | None = None
    power_cost: float | None = None
    other_overhead: float | None = None
    consumptions: list[ProductionConsumptionInput] | None = None

    @field_validator("batch_count")
    @classmethod
    def batch_positive(cls, v: float | None) -> float | None:
        if v is not None and v <= 0:
            raise ValueError("Batch count must be greater than 0")
        return v

    @field_validator("actual_good_output", "wastage_output", "labour_cost", "gas_cost", "power_cost", "other_overhead")
    @classmethod
    def non_negative(cls, v: float | None) -> float | None:
        if v is not None and v < 0:
            raise ValueError("Value cannot be negative")
        return v


class ProductionCancelRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Cancellation reason is required")
        return v.strip()


class ProductionConsumptionResponse(BaseModel):
    id: str
    production_run_id: str
    material_type: str
    material_id: str
    material_name: str
    planned_quantity: float
    actual_quantity: float
    damaged_quantity: float
    total_consumed: float
    unit: str
    variance_quantity: float
    variance_percentage: float
    is_flagged: bool
    unit_cost: float
    total_cost: float

    model_config = ConfigDict(from_attributes=True)


class ProductionWastageResponse(BaseModel):
    id: str
    production_run_id: str
    material_type: str
    material_id: str
    material_name: str
    quantity: float
    unit: str
    reason: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ProductionCostResponse(BaseModel):
    labour_cost: float = 0.0
    gas_cost: float = 0.0
    power_cost: float = 0.0
    other_overhead: float = 0.0

    model_config = ConfigDict(from_attributes=True)


class ProductionRunResponse(BaseModel):
    id: str
    production_number: str
    product_id: str
    product_code: str | None = None
    product_name: str | None = None
    bom_id: str
    bom_code: str | None = None
    bom_version: int | None = None
    production_date: date
    batch_count: float
    planned_output: float
    actual_good_output: float
    wastage_output: float
    output_unit: str
    yield_percentage: float
    yield_variance_pct: float
    yield_flagged: bool
    total_material_cost: float
    total_packaging_cost: float
    total_overhead_cost: float
    total_production_cost: float
    cost_per_packet: float
    valuation_method: str
    status: str
    notes: str | None = None
    created_by: str | None = None
    posted_at: datetime | None = None
    cancellation_reason: str | None = None
    consumptions: list[ProductionConsumptionResponse] = []
    wastage_entries: list[ProductionWastageResponse] = []
    cost_details: ProductionCostResponse | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
