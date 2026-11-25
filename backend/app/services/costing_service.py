from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from sqlalchemy.orm import Session

from app.services import stock_service, unit_service


def _q2(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_item_cost(
    db: Session,
    material_type: str,
    material_id: str,
    consumed_qty: Decimal,
    consumed_unit: str,
) -> tuple[Decimal, Decimal]:
    """
    Calculate (unit_cost_in_consumed_unit, total_cost) using Weighted Average Cost.
    """
    _, _, base_unit, _, _ = stock_service._resolve_item_meta(db, material_type, material_id)
    wac_per_base = stock_service.get_weighted_avg_cost(db, material_type, material_id)

    qty_in_base = (
        unit_service.convert_decimal(consumed_qty, consumed_unit, base_unit)
        if consumed_unit != base_unit
        else Decimal(str(consumed_qty))
    )
    total_cost = _q2(qty_in_base * wac_per_base)

    unit_cost_display = (
        unit_service.convert_unit_cost(wac_per_base, base_unit, consumed_unit)
        if consumed_unit != base_unit
        else wac_per_base
    ).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)

    return unit_cost_display, total_cost


def calculate_cost_per_packet(total_production_cost: Decimal, actual_good_output: Decimal) -> Decimal:
    good = Decimal(str(actual_good_output))
    if good <= Decimal("0"):
        return Decimal("0.00")
    return (Decimal(str(total_production_cost)) / good).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
