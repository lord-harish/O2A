from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

TWO_PLACES = Decimal("0.01")


def _q2(value: Decimal) -> Decimal:
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class TaxBreakdown:
    subtotal: Decimal
    discount: Decimal
    taxable_value: Decimal
    gst_rate: Decimal
    is_intra_state: bool
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    total_tax: Decimal
    line_total: Decimal


def is_intra_state_supply(company_state: str, customer_state: str | None) -> bool:
    """
    Determine whether supply is intra-state by comparing configured company state
    against the customer's state. Defaults to intra-state only if customer state is blank.
    """
    comp = (company_state or "").strip().lower()
    cust = (customer_state or "").strip().lower()
    if not cust:
        return True
    return comp == cust


def calculate_line_tax(
    quantity: Decimal,
    unit_price: Decimal,
    discount: Decimal,
    gst_rate: Decimal,
    company_state: str,
    customer_state: str | None,
) -> TaxBreakdown:
    """Calculate exact Decimal-safe line GST breakdown (CGST+SGST vs IGST)."""
    qty = Decimal(str(quantity))
    price = Decimal(str(unit_price))
    disc = Decimal(str(discount))
    rate = Decimal(str(gst_rate))

    subtotal = _q2(qty * price)
    taxable = _q2(subtotal - disc)
    if taxable < Decimal("0.00"):
        raise ValueError("Discount cannot exceed subtotal")

    intra = is_intra_state_supply(company_state, customer_state)
    total_gst = _q2(taxable * rate / Decimal("100"))

    if intra:
        cgst = _q2(total_gst / Decimal("2"))
        sgst = _q2(total_gst - cgst)
        igst = Decimal("0.00")
    else:
        cgst = Decimal("0.00")
        sgst = Decimal("0.00")
        igst = total_gst

    total_tax = _q2(cgst + sgst + igst)
    line_total = _q2(taxable + total_tax)

    return TaxBreakdown(
        subtotal=subtotal,
        discount=_q2(disc),
        taxable_value=taxable,
        gst_rate=_q2(rate),
        is_intra_state=intra,
        cgst_amount=cgst,
        sgst_amount=sgst,
        igst_amount=igst,
        total_tax=total_tax,
        line_total=line_total,
    )
