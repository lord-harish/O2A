from __future__ import annotations

from decimal import Decimal

VALID_UNITS = ["kg", "g", "L", "ml", "piece", "packet", "carton"]

# Physical metric conversions only; packaging conversions (e.g. carton -> packet)
# must be passed explicitly via custom_conversions rather than globally hardcoded.
CONVERSIONS: dict[str, dict[str, Decimal]] = {
    "kg": {"g": Decimal("1000")},
    "g": {"kg": Decimal("0.001")},
    "L": {"ml": Decimal("1000")},
    "ml": {"L": Decimal("0.001")},
}


def validate_unit(unit: str) -> bool:
    return unit in VALID_UNITS


def convert_decimal(
    value: float | Decimal,
    from_unit: str,
    to_unit: str,
    custom_conversions: dict[tuple[str, str], float | Decimal] | None = None,
) -> Decimal:
    if not validate_unit(from_unit):
        raise ValueError(f"Unsupported unit: {from_unit}")
    if not validate_unit(to_unit):
        raise ValueError(f"Unsupported unit: {to_unit}")

    val_dec = Decimal(str(value))
    if from_unit == to_unit:
        return val_dec

    if custom_conversions and (from_unit, to_unit) in custom_conversions:
        factor = Decimal(str(custom_conversions[(from_unit, to_unit)]))
        return val_dec * factor

    if from_unit in CONVERSIONS and to_unit in CONVERSIONS[from_unit]:
        factor = CONVERSIONS[from_unit][to_unit]
        return val_dec * factor

    raise ValueError(f"Cannot convert from '{from_unit}' to '{to_unit}'")


def convert_unit(
    value: float | Decimal,
    from_unit: str,
    to_unit: str,
    custom_conversions: dict[tuple[str, str], float | Decimal] | None = None,
) -> float:
    return float(convert_decimal(value, from_unit, to_unit, custom_conversions=custom_conversions))


def convert_unit_cost(
    cost_per_from_unit: Decimal,
    from_unit: str,
    to_unit: str,
    custom_conversions: dict[tuple[str, str], float | Decimal] | None = None,
) -> Decimal:
    """Convert unit cost (e.g. Rs 45/kg -> Rs 0.045/g) preserving Decimal precision."""
    if from_unit == to_unit:
        return Decimal(str(cost_per_from_unit))
    qty_in_to = convert_decimal(Decimal("1"), from_unit, to_unit, custom_conversions=custom_conversions)
    return Decimal(str(cost_per_from_unit)) / qty_in_to
