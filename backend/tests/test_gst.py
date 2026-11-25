"""Decimal-safe GST & Place of Supply calculation tests."""
from decimal import Decimal

from app.services.tax_service import calculate_line_tax, is_intra_state_supply


def test_intra_state_benchmark_calculation():
    # ₹50 × 150 = ₹7,500; 5% GST -> CGST ₹187.50 + SGST ₹187.50 = ₹7,875
    res = calculate_line_tax(
        quantity=Decimal("150"),
        unit_price=Decimal("50.00"),
        discount=Decimal("0.00"),
        gst_rate=Decimal("5.00"),
        company_state="Tamil Nadu",
        customer_state="Tamil Nadu",
    )
    assert res.is_intra_state is True
    assert res.taxable_value == Decimal("7500.00")
    assert res.cgst_amount == Decimal("187.50")
    assert res.sgst_amount == Decimal("187.50")
    assert res.igst_amount == Decimal("0.00")
    assert res.total_tax == Decimal("375.00")
    assert res.line_total == Decimal("7875.00")


def test_inter_state_igst_calculation():
    # 120 × ₹50 = ₹6,000; 5% IGST = ₹300.00; Total = ₹6,300.00
    res = calculate_line_tax(
        quantity=Decimal("120"),
        unit_price=Decimal("50.00"),
        discount=Decimal("0.00"),
        gst_rate=Decimal("5.00"),
        company_state="Tamil Nadu",
        customer_state="Karnataka",
    )
    assert res.is_intra_state is False
    assert res.taxable_value == Decimal("6000.00")
    assert res.cgst_amount == Decimal("0.00")
    assert res.sgst_amount == Decimal("0.00")
    assert res.igst_amount == Decimal("300.00")
    assert res.line_total == Decimal("6300.00")


def test_gst_rounding_precision():
    # ₹33.33 × 1 = ₹33.33; 5% = 1.6665 -> 1.67 total GST -> CGST 0.84, SGST 0.83
    res = calculate_line_tax(
        quantity=Decimal("1"),
        unit_price=Decimal("33.33"),
        discount=Decimal("0.00"),
        gst_rate=Decimal("5.00"),
        company_state="Tamil Nadu",
        customer_state="tamil nadu",
    )
    assert is_intra_state_supply("Tamil Nadu", "tamil nadu") is True
    assert res.total_tax == Decimal("1.67")
    assert res.cgst_amount + res.sgst_amount == Decimal("1.67")
    assert res.line_total == Decimal("35.00")
