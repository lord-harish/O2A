from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


@dataclass(frozen=True)
class VarianceResult:
    variance_quantity: Decimal
    variance_percentage: Decimal
    is_flagged: bool


@dataclass(frozen=True)
class YieldVarianceResult:
    yield_percentage: Decimal
    yield_variance_pct: Decimal
    is_flagged: bool


def calculate_consumption_variance(
    planned: Decimal,
    actual: Decimal,
    tolerance_pct: Decimal,
) -> VarianceResult:
    planned_dec = Decimal(str(planned))
    actual_dec = Decimal(str(actual))
    tol = Decimal(str(tolerance_pct))

    var_qty = (actual_dec - planned_dec).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    if planned_dec > Decimal("0"):
        var_pct = ((var_qty / planned_dec) * Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    else:
        var_pct = Decimal("0.00")

    is_flagged = abs(var_pct) > tol
    return VarianceResult(
        variance_quantity=var_qty,
        variance_percentage=var_pct,
        is_flagged=is_flagged,
    )


def calculate_yield_variance(
    planned_output: Decimal,
    actual_good_output: Decimal,
    tolerance_pct: Decimal,
) -> YieldVarianceResult:
    planned_dec = Decimal(str(planned_output))
    actual_dec = Decimal(str(actual_good_output))
    tol = Decimal(str(tolerance_pct))

    if planned_dec > Decimal("0"):
        yield_pct = ((actual_dec / planned_dec) * Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        var_pct = (((actual_dec - planned_dec) / planned_dec) * Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    else:
        yield_pct = Decimal("0.00")
        var_pct = Decimal("0.00")

    is_flagged = abs(var_pct) > tol
    return YieldVarianceResult(
        yield_percentage=yield_pct,
        yield_variance_pct=var_pct,
        is_flagged=is_flagged,
    )
