from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

from sqlalchemy.orm import Session

from app.models.company_settings import CompanySettings
from app.schemas.company_settings import CompanySettingsUpdate


def get_or_create_company_settings(db: Session) -> CompanySettings:
    settings_row = db.query(CompanySettings).first()
    if settings_row is None:
        settings_row = CompanySettings(
            id=str(uuid4()),
            company_name="O2A Foods Pvt. Ltd.",
            company_address="Plot 14, SIDCO Food Industrial Park, Chennai, Tamil Nadu - 600098",
            company_state="Tamil Nadu",
            company_state_code="33",
            company_gstin="33AABCO1234F1Z5",
            invoice_prefix="INV",
            financial_year="2026-27",
            production_variance_tolerance=Decimal("3.00"),
            default_payment_terms_days=30,
        )
        db.add(settings_row)
        db.commit()
        db.refresh(settings_row)
    return settings_row


def update_company_settings(db: Session, payload: CompanySettingsUpdate) -> CompanySettings:
    settings_row = get_or_create_company_settings(db)
    settings_row.company_name = payload.company_name
    settings_row.company_address = payload.company_address
    settings_row.company_state = payload.company_state
    settings_row.company_state_code = payload.company_state_code
    settings_row.company_gstin = payload.company_gstin
    settings_row.invoice_prefix = payload.invoice_prefix.upper()
    settings_row.financial_year = payload.financial_year
    settings_row.production_variance_tolerance = Decimal(
        str(payload.production_variance_tolerance)
    ).quantize(Decimal("0.01"))
    settings_row.default_payment_terms_days = int(payload.default_payment_terms_days)
    db.commit()
    db.refresh(settings_row)
    return settings_row
