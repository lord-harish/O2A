from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.stock import (
    InventoryBalanceResponse,
    StockLedgerRowResponse,
    StockReconciliationItem,
    StockReportRow,
)
from app.services import stock_service

router = APIRouter()

inv_readers = RoleChecker(["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER", "AUDITOR"])


@router.get("/balances", response_model=list[InventoryBalanceResponse])
async def get_inventory_balances(
    item_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(inv_readers),
):
    return stock_service.get_all_inventory_balances(db, item_type=item_type)


@router.get("/ledger", response_model=list[StockLedgerRowResponse])
async def get_inventory_ledger(
    item_id: str | None = Query(default=None),
    item_type: str | None = Query(default=None),
    movement_type: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(inv_readers),
):
    return stock_service.get_ledger(
        db=db,
        item_id=item_id,
        item_type=item_type,
        movement_type=movement_type,
        date_from=date_from,
        date_to=date_to,
    )


@router.get("/reconciliation", response_model=list[StockReconciliationItem])
async def get_stock_reconciliation(
    db: Session = Depends(get_db),
    _current_user: User = Depends(inv_readers),
):
    return stock_service.reconcile_stock(db)


@router.get("/stock-report", response_model=list[StockReportRow])
async def get_stock_report(
    item_type: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(inv_readers),
):
    return stock_service.get_stock_report(
        db=db,
        item_type=item_type,
        date_from=date_from,
        date_to=date_to,
    )
