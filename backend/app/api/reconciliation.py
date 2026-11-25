from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.services import reconciliation_service

router = APIRouter()

audit_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR"])


@router.get("/")
@router.get("", include_in_schema=False)
async def get_system_reconciliation(
    db: Session = Depends(get_db),
    _current_user: User = Depends(audit_readers),
):
    return reconciliation_service.run_system_reconciliation(db)


@router.get("/month-end")
async def get_month_end_checklist(
    year: int = Query(..., ge=2020, le=2100),
    month: int = Query(..., ge=1, le=12),
    record_audit: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(audit_readers),
):
    return reconciliation_service.get_month_end_report(
        db=db,
        year=year,
        month=month,
        user_id=current_user.id if record_audit else None,
    )
