"""Unit conversion and validation service tests."""
import pytest

from app.services.unit_service import convert_unit, validate_unit


def test_kg_to_g():
    assert convert_unit(1, "kg", "g") == 1000.0


def test_l_to_ml():
    assert convert_unit(1, "L", "ml") == 1000.0


def test_g_to_kg():
    assert convert_unit(1000, "g", "kg") == 1.0


def test_ml_to_l():
    assert convert_unit(2500, "ml", "L") == 2.5


def test_unrelated_conversion_raises():
    with pytest.raises(ValueError):
        convert_unit(1, "kg", "ml")


def test_configurable_packaging_conversion():
    # Packaging conversions are passed explicitly rather than hardcoded globally
    with pytest.raises(ValueError):
        convert_unit(1, "carton", "packet")

    result = convert_unit(2, "carton", "packet", custom_conversions={("carton", "packet"): 20})
    assert result == 40.0


def test_valid_units():
    for unit in ["kg", "g", "L", "ml", "piece", "packet", "carton"]:
        assert validate_unit(unit) is True


def test_invalid_unit():
    assert validate_unit("invalid_unit") is False
