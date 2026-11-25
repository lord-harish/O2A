from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker, get_current_active_user
from app.models.user import User
from app.schemas.company_settings import CompanySettingsResponse, CompanySettingsUpdate
from app.services import audit_service, company_service

router = APIRouter()

admin_only = RoleChecker(["ADMIN"])


@router.get("/company", response_model=CompanySettingsResponse)
async def get_company_settings(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_active_user),
):
    row = company_service.get_or_create_company_settings(db)
    return CompanySettingsResponse.model_validate(row)


@router.put("/company", response_model=CompanySettingsResponse)
async def update_company_settings(
    request: Request,
    payload: CompanySettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    old = company_service.get_or_create_company_settings(db)
    old_values = {"company_state": old.company_state, "company_gstin": old.company_gstin}
    updated = company_service.update_company_settings(db, payload)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="UPDATE",
        entity_type="COMPANY_SETTINGS",
        entity_id=updated.id,
        old_values=old_values,
        new_values={
            "company_state": updated.company_state,
            "company_gstin": updated.company_gstin,
            "financial_year": updated.financial_year,
        },
        ip_address=ip,
    )
    return CompanySettingsResponse.model_validate(updated)
