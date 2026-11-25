from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.services import receivable_service

router = APIRouter()

ar_readers = RoleChecker(["ADMIN", "OWNER", "ACCOUNTANT", "AUDITOR"])


@router.get("/")
@router.get("", include_in_schema=False)
async def get_receivables(
    customer_id: str | None = Query(default=None),
    as_of_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(ar_readers),
):
    return receivable_service.get_receivables_summary(
        db=db, customer_id=customer_id, as_of_date=as_of_date
    )


@router.get("/ageing")
async def get_receivables_ageing(
    customer_id: str | None = Query(default=None),
    as_of_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(ar_readers),
):
    return receivable_service.get_receivable_ageing(
        db=db, as_of_date=as_of_date, customer_id=customer_id
    )


@router.get("/customers/{customer_id}/statement")
async def get_customer_statement(
    customer_id: str,
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(ar_readers),
):
    stmt = receivable_service.get_customer_statement(
        db=db, customer_id=customer_id, date_from=date_from, date_to=date_to
    )
    if stmt.get("customer") is None and "customer_id" not in stmt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return stmt
