from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin


class ProductionRun(Base, TimestampMixin):
    __tablename__ = "production_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    production_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(36), ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True)
    bom_id: Mapped[str] = mapped_column(String(36), ForeignKey("boms.id", ondelete="RESTRICT"), nullable=False, index=True)
    production_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    batch_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    planned_output: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    actual_good_output: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    wastage_output: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    output_unit: Mapped[str] = mapped_column(String(20), nullable=False, default="packet")

    yield_percentage: Mapped[Decimal] = mapped_column(Numeric(7, 2), nullable=False, default=Decimal("0.00"))
    yield_variance_pct: Mapped[Decimal] = mapped_column(Numeric(7, 2), nullable=False, default=Decimal("0.00"))
    yield_flagged: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    total_material_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    total_packaging_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    total_overhead_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    total_production_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    cost_per_packet: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    valuation_method: Mapped[str] = mapped_column(String(50), nullable=False, default="Weighted Average Cost")

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="DRAFT", index=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    posted_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    posted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancellation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    product = relationship("Product")
    bom = relationship("BOM")
    creator = relationship("User", foreign_keys=[created_by])
    consumptions: Mapped[list["ProductionConsumption"]] = relationship(
        "ProductionConsumption",
        back_populates="production_run",
        cascade="all, delete-orphan",
    )
    wastage_entries: Mapped[list["ProductionWastage"]] = relationship(
        "ProductionWastage",
        back_populates="production_run",
        cascade="all, delete-orphan",
    )
    cost_details: Mapped["ProductionCost | None"] = relationship(
        "ProductionCost",
        back_populates="production_run",
        uselist=False,
        cascade="all, delete-orphan",
    )


class ProductionConsumption(Base):
    __tablename__ = "production_consumptions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    production_run_id: Mapped[str] = mapped_column(String(36), ForeignKey("production_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    material_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    material_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    material_name: Mapped[str] = mapped_column(String(200), nullable=False)
    planned_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False)
    actual_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False)
    damaged_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False, default=Decimal("0.0000"))
    unit: Mapped[str] = mapped_column(String(20), nullable=False)

    variance_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False, default=Decimal("0.0000"))
    variance_percentage: Mapped[Decimal] = mapped_column(Numeric(7, 2), nullable=False, default=Decimal("0.00"))
    is_flagged: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    unit_cost: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False, default=Decimal("0.0000"))
    total_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))

    production_run: Mapped["ProductionRun"] = relationship("ProductionRun", back_populates="consumptions")


class ProductionWastage(Base):
    __tablename__ = "production_wastage"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    production_run_id: Mapped[str] = mapped_column(String(36), ForeignKey("production_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    material_type: Mapped[str] = mapped_column(String(20), nullable=False)
    material_id: Mapped[str] = mapped_column(String(36), nullable=False)
    material_name: Mapped[str] = mapped_column(String(200), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)
    reason: Mapped[str | None] = mapped_column(String(255), nullable=True)

    production_run: Mapped["ProductionRun"] = relationship("ProductionRun", back_populates="wastage_entries")


class ProductionCost(Base):
    __tablename__ = "production_costs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    production_run_id: Mapped[str] = mapped_column(String(36), ForeignKey("production_runs.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    labour_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    gas_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    power_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    other_overhead: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))

    production_run: Mapped["ProductionRun"] = relationship("ProductionRun", back_populates="cost_details")
