from __future__ import annotations

from uuid import uuid4

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin


class CompanySettings(Base, TimestampMixin):
    __tablename__ = "company_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    company_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    company_state: Mapped[str] = mapped_column(String(100), nullable=False)
    company_state_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    company_gstin: Mapped[str | None] = mapped_column(String(15), nullable=True)
    invoice_prefix: Mapped[str] = mapped_column(String(20), nullable=False, default="INV")
    financial_year: Mapped[str] = mapped_column(String(20), nullable=False, default="2026-27")
