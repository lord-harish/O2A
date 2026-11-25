from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.production import (
    ProductionCancelRequest,
    ProductionRunCreate,
    ProductionRunResponse,
    ProductionRunUpdate,
)
from app.services import production_service

router = APIRouter()

prod_readers = RoleChecker(["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER", "AUDITOR"])
prod_writers = RoleChecker(["ADMIN", "PRODUCTION"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_production_runs(
    product_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_readers),
):
    skip = (page - 1) * page_size
    items, total = production_service.get_production_runs(
        db=db,
        product_id=product_id,
        status_filter=status_filter,
        date_from=date_from,
        date_to=date_to,
        skip=skip,
        limit=page_size,
    )
    return {
        "items": [production_service.serialize_production_run(r) for r in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/", response_model=ProductionRunResponse, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=ProductionRunResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_production_run(
    request: Request,
    payload: ProductionRunCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_writers),
):
    ip = request.client.host if request.client else None
    run = production_service.create_production_run(db, payload, current_user.id, ip_address=ip)
    return production_service.serialize_production_run(run)


@router.get("/{run_id}", response_model=ProductionRunResponse)
async def get_production_run(
    run_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_readers),
):
    run = production_service.get_production_run(db, run_id)
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Production run not found")
    return production_service.serialize_production_run(run)


@router.put("/{run_id}", response_model=ProductionRunResponse)
async def update_production_run(
    run_id: str,
    request: Request,
    payload: ProductionRunUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_writers),
):
    ip = request.client.host if request.client else None
    run = production_service.update_production_run(db, run_id, payload, current_user.id, ip_address=ip)
    return production_service.serialize_production_run(run)


@router.post("/{run_id}/post", response_model=ProductionRunResponse)
async def post_production_run(
    run_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_writers),
):
    ip = request.client.host if request.client else None
    run = production_service.post_production_run(db, run_id, current_user.id, ip_address=ip)
    return production_service.serialize_production_run(run)


@router.post("/{run_id}/cancel", response_model=ProductionRunResponse)
async def cancel_production_run(
    run_id: str,
    request: Request,
    payload: ProductionCancelRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(prod_writers),
):
    ip = request.client.host if request.client else None
    run = production_service.cancel_production_run(db, run_id, current_user.id, payload.reason, ip_address=ip)
    return production_service.serialize_production_run(run)


@router.get("/{run_id}/variance")
async def get_production_variance(
    run_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_readers),
):
    run = production_service.get_production_run(db, run_id)
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Production run not found")
    serialized = production_service.serialize_production_run(run)
    return {
        "production_run_id": serialized.id,
        "production_number": serialized.production_number,
        "product_name": serialized.product_name,
        "planned_output": serialized.planned_output,
        "actual_good_output": serialized.actual_good_output,
        "yield_percentage": serialized.yield_percentage,
        "yield_variance_pct": serialized.yield_variance_pct,
        "yield_flagged": serialized.yield_flagged,
        "items": serialized.consumptions,
    }


@router.get("/{run_id}/cost")
async def get_production_cost(
    run_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(prod_readers),
):
    run = production_service.get_production_run(db, run_id)
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Production run not found")
    serialized = production_service.serialize_production_run(run)
    return {
        "production_run_id": serialized.id,
        "production_number": serialized.production_number,
        "product_name": serialized.product_name,
        "valuation_method": serialized.valuation_method,
        "overhead_allocation": "Directly assigned to production run",
        "total_material_cost": serialized.total_material_cost,
        "total_packaging_cost": serialized.total_packaging_cost,
        "total_overhead_cost": serialized.total_overhead_cost,
        "total_production_cost": serialized.total_production_cost,
        "actual_good_output": serialized.actual_good_output,
        "cost_per_packet": serialized.cost_per_packet,
        "cost_details": serialized.cost_details,
        "items": serialized.consumptions,
    }
