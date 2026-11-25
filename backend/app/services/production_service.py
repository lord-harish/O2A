from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.bom import BOM
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product
from app.models.production import (
    ProductionConsumption,
    ProductionCost,
    ProductionRun,
    ProductionWastage,
)
from app.models.raw_material import RawMaterial
from app.schemas.production import (
    ProductionConsumptionInput,
    ProductionConsumptionResponse,
    ProductionCostResponse,
    ProductionRunCreate,
    ProductionRunResponse,
    ProductionRunUpdate,
    ProductionWastageResponse,
)
from app.services import (
    audit_service,
    company_service,
    costing_service,
    stock_service,
    unit_service,
    variance_service,
)


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _generate_production_number(db: Session, prod_date: date) -> str:
    prefix = f"PR-{prod_date.year}-"
    existing_max = (
        db.query(func.max(ProductionRun.production_number))
        .filter(ProductionRun.production_number.like(f"{prefix}%"))
        .scalar()
    )
    seq = 1
    if existing_max:
        try:
            seq = int(existing_max.split("-")[-1]) + 1
        except ValueError:
            seq = db.query(ProductionRun).count() + 1
    return f"{prefix}{seq:06d}"


def _resolve_material_name_and_unit(db: Session, material_type: str, material_id: str) -> tuple[str, str]:
    if material_type == "RAW_MATERIAL":
        rm = db.query(RawMaterial).filter(RawMaterial.id == material_id).first()
        if rm:
            return rm.name, rm.base_unit
    elif material_type == "PACKAGING":
        pm = db.query(PackagingMaterial).filter(PackagingMaterial.id == material_id).first()
        if pm:
            return pm.name, pm.base_unit
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Material '{material_id}' ({material_type}) not found",
    )


def serialize_production_run(run: ProductionRun) -> ProductionRunResponse:
    consumptions_out = [
        ProductionConsumptionResponse(
            id=c.id,
            production_run_id=c.production_run_id,
            material_type=c.material_type,
            material_id=c.material_id,
            material_name=c.material_name,
            planned_quantity=float(c.planned_quantity),
            actual_quantity=float(c.actual_quantity),
            damaged_quantity=float(c.damaged_quantity),
            total_consumed=float(Decimal(str(c.actual_quantity)) + Decimal(str(c.damaged_quantity))),
            unit=c.unit,
            variance_quantity=float(c.variance_quantity),
            variance_percentage=float(c.variance_percentage),
            is_flagged=c.is_flagged,
            unit_cost=float(c.unit_cost),
            total_cost=float(c.total_cost),
        )
        for c in run.consumptions
    ]
    wastage_out = [
        ProductionWastageResponse(
            id=w.id,
            production_run_id=w.production_run_id,
            material_type=w.material_type,
            material_id=w.material_id,
            material_name=w.material_name,
            quantity=float(w.quantity),
            unit=w.unit,
            reason=w.reason,
        )
        for w in run.wastage_entries
    ]
    cost_out = (
        ProductionCostResponse(
            labour_cost=float(run.cost_details.labour_cost),
            gas_cost=float(run.cost_details.gas_cost),
            power_cost=float(run.cost_details.power_cost),
            other_overhead=float(run.cost_details.other_overhead),
        )
        if run.cost_details
        else None
    )

    return ProductionRunResponse(
        id=run.id,
        production_number=run.production_number,
        product_id=run.product_id,
        product_code=run.product.product_code if run.product else None,
        product_name=run.product.name if run.product else None,
        bom_id=run.bom_id,
        bom_code=run.bom.bom_code if run.bom else None,
        bom_version=run.bom.version if run.bom else None,
        production_date=run.production_date,
        batch_count=float(run.batch_count),
        planned_output=float(run.planned_output),
        actual_good_output=float(run.actual_good_output),
        wastage_output=float(run.wastage_output),
        output_unit=run.output_unit,
        yield_percentage=float(run.yield_percentage),
        yield_variance_pct=float(run.yield_variance_pct),
        yield_flagged=run.yield_flagged,
        total_material_cost=float(run.total_material_cost),
        total_packaging_cost=float(run.total_packaging_cost),
        total_overhead_cost=float(run.total_overhead_cost),
        total_production_cost=float(run.total_production_cost),
        cost_per_packet=float(run.cost_per_packet),
        valuation_method=run.valuation_method,
        status=run.status,
        notes=run.notes,
        created_by=run.created_by,
        posted_at=run.posted_at,
        cancellation_reason=run.cancellation_reason,
        consumptions=consumptions_out,
        wastage_entries=wastage_out,
        cost_details=cost_out,
        created_at=run.created_at,
        updated_at=run.updated_at,
    )


def get_production_runs(
    db: Session,
    product_id: str | None = None,
    status_filter: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[ProductionRun], int]:
    query = db.query(ProductionRun).options(
        joinedload(ProductionRun.product),
        joinedload(ProductionRun.bom),
        joinedload(ProductionRun.consumptions),
        joinedload(ProductionRun.wastage_entries),
        joinedload(ProductionRun.cost_details),
    )
    if product_id:
        query = query.filter(ProductionRun.product_id == product_id)
    if status_filter:
        query = query.filter(ProductionRun.status == status_filter)
    if date_from:
        query = query.filter(ProductionRun.production_date >= date_from)
    if date_to:
        query = query.filter(ProductionRun.production_date <= date_to)

    total = query.count()
    items = query.order_by(ProductionRun.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_production_run(db: Session, run_id: str) -> ProductionRun | None:
    return (
        db.query(ProductionRun)
        .options(
            joinedload(ProductionRun.product),
            joinedload(ProductionRun.bom),
            joinedload(ProductionRun.consumptions),
            joinedload(ProductionRun.wastage_entries),
            joinedload(ProductionRun.cost_details),
        )
        .filter(ProductionRun.id == run_id)
        .first()
    )


def _recalculate_run_metrics(
    db: Session,
    run: ProductionRun,
    bom: BOM,
    consumption_inputs: list | None,
) -> None:
    company = company_service.get_or_create_company_settings(db)
    tol = Decimal(str(company.production_variance_tolerance))
    batch_cnt = Decimal(str(run.batch_count))

    run.planned_output = _q2(Decimal(str(bom.expected_output)) * batch_cnt)
    run.output_unit = bom.output_unit

    y_var = variance_service.calculate_yield_variance(
        planned_output=run.planned_output,
        actual_good_output=Decimal(str(run.actual_good_output)),
        tolerance_pct=tol,
    )
    run.yield_percentage = y_var.yield_percentage
    run.yield_variance_pct = y_var.yield_variance_pct
    run.yield_flagged = y_var.is_flagged

    bom_by_mat = {(bi.material_type, bi.material_id): bi for bi in bom.items}
    input_by_mat = (
        {(ci.material_type, ci.material_id): ci for ci in consumption_inputs}
        if consumption_inputs is not None
        else {}
    )

    db.query(ProductionConsumption).filter(ProductionConsumption.production_run_id == run.id).delete()
    db.query(ProductionWastage).filter(ProductionWastage.production_run_id == run.id).delete()
    run.consumptions = []
    run.wastage_entries = []

    raw_cost_total = Decimal("0.00")
    pkg_cost_total = Decimal("0.00")

    # Build consumptions for every BOM item (plus any extra ad-hoc material in input)
    seen_keys: set[tuple[str, str]] = set()
    ordered_keys = list(bom_by_mat.keys()) + [k for k in input_by_mat.keys() if k not in bom_by_mat]

    for key in ordered_keys:
        if key in seen_keys:
            continue
        seen_keys.add(key)
        mat_type, mat_id = key
        mat_name, _ = _resolve_material_name_and_unit(db, mat_type, mat_id)

        bom_item = bom_by_mat.get(key)
        inp = input_by_mat.get(key)

        target_unit = inp.unit if inp else (bom_item.unit if bom_item else "piece")
        if bom_item:
            planned_in_bom_unit = Decimal(str(bom_item.quantity)) * batch_cnt
            planned_qty = (
                unit_service.convert_decimal(planned_in_bom_unit, bom_item.unit, target_unit)
                if bom_item.unit != target_unit
                else planned_in_bom_unit
            )
        else:
            planned_qty = Decimal("0.0000")

        if inp is not None:
            actual_qty = Decimal(str(inp.actual_quantity))
            damaged_qty = Decimal(str(inp.damaged_quantity))
            wastage_reason = inp.wastage_reason
        else:
            # Default initial draft to planned quantity until supervisor enters actuals
            actual_qty = planned_qty
            damaged_qty = Decimal("0.0000")
            wastage_reason = None

        total_consumed = actual_qty + damaged_qty
        c_var = variance_service.calculate_consumption_variance(
            planned=planned_qty,
            actual=total_consumed,
            tolerance_pct=tol,
        )

        unit_cost_disp, line_cost = costing_service.compute_item_cost(
            db=db,
            material_type=mat_type,
            material_id=mat_id,
            consumed_qty=total_consumed,
            consumed_unit=target_unit,
        )

        if mat_type == "RAW_MATERIAL":
            raw_cost_total += line_cost
        else:
            pkg_cost_total += line_cost

        cons = ProductionConsumption(
            id=str(uuid4()),
            production_run_id=run.id,
            material_type=mat_type,
            material_id=mat_id,
            material_name=mat_name,
            planned_quantity=planned_qty.quantize(Decimal("0.0001")),
            actual_quantity=actual_qty.quantize(Decimal("0.0001")),
            damaged_quantity=damaged_qty.quantize(Decimal("0.0001")),
            unit=target_unit,
            variance_quantity=c_var.variance_quantity,
            variance_percentage=c_var.variance_percentage,
            is_flagged=c_var.is_flagged,
            unit_cost=unit_cost_disp,
            total_cost=line_cost,
        )
        db.add(cons)
        run.consumptions.append(cons)

        if damaged_qty > Decimal("0"):
            w = ProductionWastage(
                id=str(uuid4()),
                production_run_id=run.id,
                material_type=mat_type,
                material_id=mat_id,
                material_name=mat_name,
                quantity=damaged_qty.quantize(Decimal("0.0001")),
                unit=target_unit,
                reason=wastage_reason or "Damaged during production",
            )
            db.add(w)
            run.wastage_entries.append(w)

    cost_row = run.cost_details
    overhead_total = (
        Decimal(str(cost_row.labour_cost))
        + Decimal(str(cost_row.gas_cost))
        + Decimal(str(cost_row.power_cost))
        + Decimal(str(cost_row.other_overhead))
    ) if cost_row else Decimal("0.00")

    run.total_material_cost = _q2(raw_cost_total)
    run.total_packaging_cost = _q2(pkg_cost_total)
    run.total_overhead_cost = _q2(overhead_total)
    run.total_production_cost = _q2(raw_cost_total + pkg_cost_total + overhead_total)
    run.cost_per_packet = costing_service.calculate_cost_per_packet(
        run.total_production_cost, Decimal(str(run.actual_good_output))
    )


def create_production_run(
    db: Session,
    payload: ProductionRunCreate,
    user_id: str,
    ip_address: str | None = None,
) -> ProductionRun:
    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    bom = (
        db.query(BOM)
        .options(joinedload(BOM.items))
        .filter(BOM.id == payload.bom_id)
        .first()
    )
    if not bom:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="BOM not found")
    if bom.product_id != product.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected BOM does not belong to this product")
    if not bom.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected BOM is inactive")

    p_date = payload.production_date or date.today()
    pr_num = _generate_production_number(db, p_date)

    run = ProductionRun(
        id=str(uuid4()),
        production_number=pr_num,
        product_id=product.id,
        bom_id=bom.id,
        production_date=p_date,
        batch_count=Decimal(str(payload.batch_count)).quantize(Decimal("0.01")),
        planned_output=Decimal("0.00"),
        actual_good_output=Decimal(str(payload.actual_good_output)).quantize(Decimal("0.01")),
        wastage_output=Decimal(str(payload.wastage_output)).quantize(Decimal("0.01")),
        output_unit=bom.output_unit,
        status="DRAFT",
        notes=payload.notes,
        created_by=user_id,
    )
    db.add(run)
    db.flush()

    cost_row = ProductionCost(
        id=str(uuid4()),
        production_run_id=run.id,
        labour_cost=_q2(Decimal(str(payload.labour_cost))),
        gas_cost=_q2(Decimal(str(payload.gas_cost))),
        power_cost=_q2(Decimal(str(payload.power_cost))),
        other_overhead=_q2(Decimal(str(payload.other_overhead))),
    )
    db.add(cost_row)
    run.cost_details = cost_row
    db.flush()

    _recalculate_run_metrics(db, run, bom, payload.consumptions)

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PRODUCTION_CREATED",
        entity_type="PRODUCTION_RUN",
        entity_id=run.id,
        new_values={"production_number": run.production_number, "batch_count": str(run.batch_count)},
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_production_run(db, run.id)  # type: ignore[return-value]


def update_production_run(
    db: Session,
    run_id: str,
    payload: ProductionRunUpdate,
    user_id: str,
    ip_address: str | None = None,
) -> ProductionRun:
    run = get_production_run(db, run_id)
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Production run not found")
    if run.status != "DRAFT":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot edit production run in status '{run.status}'",
        )

    if payload.batch_count is not None:
        run.batch_count = Decimal(str(payload.batch_count)).quantize(Decimal("0.01"))
    if payload.actual_good_output is not None:
        run.actual_good_output = Decimal(str(payload.actual_good_output)).quantize(Decimal("0.01"))
    if payload.wastage_output is not None:
        run.wastage_output = Decimal(str(payload.wastage_output)).quantize(Decimal("0.01"))
    if payload.notes is not None:
        run.notes = payload.notes

    if run.cost_details:
        if payload.labour_cost is not None:
            run.cost_details.labour_cost = _q2(Decimal(str(payload.labour_cost)))
        if payload.gas_cost is not None:
            run.cost_details.gas_cost = _q2(Decimal(str(payload.gas_cost)))
        if payload.power_cost is not None:
            run.cost_details.power_cost = _q2(Decimal(str(payload.power_cost)))
        if payload.other_overhead is not None:
            run.cost_details.other_overhead = _q2(Decimal(str(payload.other_overhead)))

    bom = db.query(BOM).options(joinedload(BOM.items)).filter(BOM.id == run.bom_id).first()
    if bom:
        eff_consumptions = payload.consumptions
        if eff_consumptions is None and run.consumptions:
            reason_by_mat = {
                (w.material_type, w.material_id): w.reason for w in run.wastage_entries
            }
            eff_consumptions = [
                ProductionConsumptionInput(
                    material_type=c.material_type,
                    material_id=c.material_id,
                    actual_quantity=float(c.actual_quantity),
                    damaged_quantity=float(c.damaged_quantity),
                    unit=c.unit,
                    wastage_reason=reason_by_mat.get((c.material_type, c.material_id)),
                )
                for c in run.consumptions
            ]
        _recalculate_run_metrics(db, run, bom, eff_consumptions)

    audit_service.log_action(
        db=db,
        user_id=user_id,
        action="PRODUCTION_EDITED",
        entity_type="PRODUCTION_RUN",
        entity_id=run.id,
        new_values={
            "actual_good_output": str(run.actual_good_output),
            "total_production_cost": str(run.total_production_cost),
        },
        ip_address=ip_address,
        commit=False,
    )
    db.commit()
    return get_production_run(db, run.id)  # type: ignore[return-value]


def post_production_run(
    db: Session,
    run_id: str,
    user_id: str,
    ip_address: str | None = None,
) -> ProductionRun:
    run = get_production_run(db, run_id)
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Production run not found")
    if run.status == "POSTED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Production run is already posted")
    if run.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot post a cancelled production run")
    if Decimal(str(run.actual_good_output)) <= Decimal("0"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Actual good output must be greater than 0 before posting",
        )

    bom = db.query(BOM).options(joinedload(BOM.items)).filter(BOM.id == run.bom_id).first()
    if not bom or not bom.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Referenced BOM is missing or inactive")

    try:
        # Refresh WAC costing and variance right before posting
        existing_inputs = [
            type(
                "InputProxy",
                (),
                {
                    "material_type": c.material_type,
                    "material_id": c.material_id,
                    "actual_quantity": float(c.actual_quantity),
                    "damaged_quantity": float(c.damaged_quantity),
                    "unit": c.unit,
                    "wastage_reason": next(
                        (w.reason for w in run.wastage_entries if w.material_id == c.material_id),
                        None,
                    ),
                },
            )()
            for c in run.consumptions
        ]
        _recalculate_run_metrics(db, run, bom, existing_inputs)

        # 1. Validate sufficient stock for every consumed material
        shortages: list[str] = []
        for c in run.consumptions:
            total_req_display = Decimal(str(c.actual_quantity)) + Decimal(str(c.damaged_quantity))
            if total_req_display <= Decimal("0"):
                continue
            _, _, base_unit, _, _ = stock_service._resolve_item_meta(db, c.material_type, c.material_id)
            req_base = (
                unit_service.convert_decimal(total_req_display, c.unit, base_unit)
                if c.unit != base_unit
                else total_req_display
            )
            avail_base = stock_service.get_current_stock(db, c.material_type, c.material_id)
            if avail_base < req_base:
                avail_disp = (
                    unit_service.convert_decimal(avail_base, base_unit, c.unit)
                    if base_unit != c.unit
                    else avail_base
                )
                short_disp = total_req_display - avail_disp
                shortages.append(
                    f"{c.material_name}: Required {total_req_display:g} {c.unit}, Available {avail_disp:g} {c.unit}, Shortage {short_disp:g} {c.unit}"
                )

        if shortages:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock — {'; '.join(shortages)}",
            )

        # 2. Create atomic raw material & packaging issue / wastage ledger movements
        for c in run.consumptions:
            act_qty = Decimal(str(c.actual_quantity))
            dmg_qty = Decimal(str(c.damaged_quantity))
            if act_qty > Decimal("0"):
                stock_service.record_stock_movement(
                    db=db,
                    item_type=c.material_type,
                    item_id=c.material_id,
                    movement_type="PRODUCTION_ISSUE",
                    quantity=-act_qty,
                    unit=c.unit,
                    source_type="PRODUCTION_RUN",
                    source_id=run.id,
                    notes=f"{run.production_number} consumption",
                    created_by=user_id,
                    commit=False,
                )
            if dmg_qty > Decimal("0"):
                stock_service.record_stock_movement(
                    db=db,
                    item_type=c.material_type,
                    item_id=c.material_id,
                    movement_type="PRODUCTION_WASTAGE",
                    quantity=-dmg_qty,
                    unit=c.unit,
                    source_type="PRODUCTION_RUN",
                    source_id=run.id,
                    notes=f"{run.production_number} damaged/wastage",
                    created_by=user_id,
                    commit=False,
                )

        # 3. Create finished-goods output movement at calculated cost per packet
        stock_service.record_stock_movement(
            db=db,
            item_type="FINISHED_GOOD",
            item_id=run.product_id,
            movement_type="PRODUCTION_OUTPUT",
            quantity=Decimal(str(run.actual_good_output)),
            unit=run.output_unit,
            unit_cost=Decimal(str(run.cost_per_packet)),
            source_type="PRODUCTION_RUN",
            source_id=run.id,
            notes=f"{run.production_number} good output",
            created_by=user_id,
            commit=False,
        )

        run.status = "POSTED"
        run.posted_by = user_id
        run.posted_at = datetime.now(timezone.utc)

        # 4. Audit events
        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="PRODUCTION_POSTED",
            entity_type="PRODUCTION_RUN",
            entity_id=run.id,
            new_values={
                "production_number": run.production_number,
                "actual_good_output": str(run.actual_good_output),
                "total_production_cost": str(run.total_production_cost),
                "cost_per_packet": str(run.cost_per_packet),
            },
            ip_address=ip_address,
            commit=False,
        )

        flagged_items = [c.material_name for c in run.consumptions if c.is_flagged]
        if run.yield_flagged or flagged_items:
            audit_service.log_action(
                db=db,
                user_id=user_id,
                action="VARIANCE_FLAGGED",
                entity_type="PRODUCTION_RUN",
                entity_id=run.id,
                new_values={
                    "yield_variance_pct": str(run.yield_variance_pct),
                    "flagged_materials": flagged_items,
                },
                ip_address=ip_address,
                commit=False,
            )

        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="COSTING_CALCULATED",
            entity_type="PRODUCTION_RUN",
            entity_id=run.id,
            new_values={
                "valuation_method": run.valuation_method,
                "total_production_cost": str(run.total_production_cost),
                "cost_per_packet": str(run.cost_per_packet),
            },
            ip_address=ip_address,
            commit=False,
        )

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to post production run: {exc}")

    return get_production_run(db, run.id)  # type: ignore[return-value]


def cancel_production_run(
    db: Session,
    run_id: str,
    user_id: str,
    reason: str,
    ip_address: str | None = None,
) -> ProductionRun:
    run = get_production_run(db, run_id)
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Production run not found")
    if run.status == "CANCELLED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Production run is already cancelled")

    try:
        if run.status == "POSTED":
            # Reverse all ledger movements created by this posted run
            for c in run.consumptions:
                total_used = Decimal(str(c.actual_quantity)) + Decimal(str(c.damaged_quantity))
                if total_used > Decimal("0"):
                    stock_service.record_stock_movement(
                        db=db,
                        item_type=c.material_type,
                        item_id=c.material_id,
                        movement_type="PRODUCTION_RETURN",
                        quantity=total_used,
                        unit=c.unit,
                        unit_cost=Decimal(str(c.unit_cost)),
                        source_type="PRODUCTION_REVERSAL",
                        source_id=run.id,
                        notes=f"Reversal of {run.production_number}: {reason}",
                        created_by=user_id,
                        commit=False,
                    )
            stock_service.record_stock_movement(
                db=db,
                item_type="FINISHED_GOOD",
                item_id=run.product_id,
                movement_type="ADJUSTMENT_OUT",
                quantity=-Decimal(str(run.actual_good_output)),
                unit=run.output_unit,
                source_type="PRODUCTION_REVERSAL",
                source_id=run.id,
                notes=f"Reversal of {run.production_number}: {reason}",
                created_by=user_id,
                commit=False,
            )

        run.status = "CANCELLED"
        run.cancelled_by = user_id
        run.cancelled_at = datetime.now(timezone.utc)
        run.cancellation_reason = reason

        audit_service.log_action(
            db=db,
            user_id=user_id,
            action="PRODUCTION_CANCELLED",
            entity_type="PRODUCTION_RUN",
            entity_id=run.id,
            new_values={"status": "CANCELLED", "reason": reason},
            ip_address=ip_address,
            commit=False,
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to cancel production run: {exc}")

    return get_production_run(db, run.id)  # type: ignore[return-value]
