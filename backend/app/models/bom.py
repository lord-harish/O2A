from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin


class BOM(Base, TimestampMixin):
    __tablename__ = "boms"
    __table_args__ = (
        UniqueConstraint("product_id", "version", name="uq_boms_product_version"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    bom_code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(36), ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True)
    batch_size: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    batch_unit: Mapped[str] = mapped_column(String(20), nullable=False)
    expected_output: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    output_unit: Mapped[str] = mapped_column(String(20), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)

    product = relationship("Product")
    items: Mapped[list["BOMItem"]] = relationship(
        "BOMItem",
        back_populates="bom",
        cascade="all, delete-orphan",
    )


class BOMItem(Base, TimestampMixin):
    __tablename__ = "bom_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    bom_id: Mapped[str] = mapped_column(String(36), ForeignKey("boms.id", ondelete="CASCADE"), nullable=False, index=True)
    material_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    material_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)

    bom: Mapped["BOM"] = relationship("BOM", back_populates="items")
