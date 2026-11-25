from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.stock import (
    FinishedGoodStockSummary,
    StockMovementCreate,
    StockMovementResponse,
)
from app.services import audit_service, stock_service

router = APIRouter()

stock_readers = RoleChecker(["ADMIN", "PRODUCTION", "OWNER", "AUDITOR", "ACCOUNTANT"])
admin_only = RoleChecker(["ADMIN"])


@router.get("/finished-goods", response_model=list[FinishedGoodStockSummary])
async def list_finished_goods_stock(
    db: Session = Depends(get_db),
    _current_user: User = Depends(stock_readers),
):
    return stock_service.get_finished_goods_summary(db)


@router.get("/movements")
async def list_stock_movements(
    item_id: str | None = Query(default=None),
    item_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(stock_readers),
):
    skip = (page - 1) * page_size
    items, total = stock_service.get_stock_movements(
        db=db,
        item_id=item_id,
        item_type=item_type,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [StockMovementResponse.model_validate(m) for m in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/movements", response_model=StockMovementResponse, status_code=status.HTTP_201_CREATED)
async def create_stock_movement(
    request: Request,
    payload: StockMovementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_only),
):
    movement = stock_service.create_manual_stock_movement(db, payload, current_user.id)
    ip = request.client.host if request.client else None
    audit_service.log_action(
        db=db,
        user_id=current_user.id,
        action="CREATE",
        entity_type="STOCK_MOVEMENT",
        entity_id=movement.id,
        new_values={
            "item_type": movement.item_type,
            "item_id": movement.item_id,
            "movement_type": movement.movement_type,
            "quantity": str(movement.quantity),
        },
        ip_address=ip,
    )
    return StockMovementResponse.model_validate(movement)
