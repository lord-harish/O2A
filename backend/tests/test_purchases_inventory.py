"""Phase 3 Purchases, Weighted Average Cost, Ledger & Reconciliation API tests."""

from decimal import Decimal

from app.models.stock_balance import StockBalance


def _setup_supplier_and_flour(client, auth_headers):
    supplier = client.post(
        "/api/suppliers",
        json={
            "supplier_code": "SUP-T01",
            "name": "Test Flour Mill",
            "state": "Tamil Nadu",
            "gstin": "33AADCF1234R1Z5",
        },
        headers=auth_headers,
    ).json()

    flour = client.post(
        "/api/raw-materials",
        json={
            "material_code": "RM-T01",
            "name": "Flour",
            "base_unit": "g",
            "reorder_level": 10000,
        },
        headers=auth_headers,
    ).json()

    return supplier, flour


def test_purchase_create_post_wac_and_ledger(client, auth_headers):
    supplier, flour = _setup_supplier_and_flour(client, auth_headers)

    # Opening stock: 100 kg @ Rs.45/kg (unit_cost is in the movement unit, here kg)
    open_res = client.post(
        "/api/stock/movements",
        json={
            "item_type": "RAW_MATERIAL",
            "item_id": flour["id"],
            "movement_type": "OPENING_STOCK",
            "quantity": 100,
            "unit": "kg",
            "unit_cost": 45.0,
        },
        headers=auth_headers,
    )
    assert open_res.status_code == 201

    # Purchase 1 (DRAFT): 60 kg @ Rs.65/kg -> verify draft doesn't move stock until posted
    draft_po = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "post_immediately": False,
            "items": [
                {
                    "material_type": "RAW_MATERIAL",
                    "material_id": flour["id"],
                    "quantity": 60,
                    "unit": "kg",
                    "unit_price": 65.0,
                    "tax_rate": 5.0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert draft_po.status_code == 201
    po_data = draft_po.json()
    assert po_data["status"] == "DRAFT"
    assert po_data["purchase_number"].startswith("PO-")
    assert po_data["subtotal"] == 3900.0
    assert po_data["tax_amount"] == 195.0
    assert po_data["total_amount"] == 4095.0

    # Balance still 100 kg before posting
    bal_before = client.get("/api/inventory/balances?item_type=RAW_MATERIAL", headers=auth_headers).json()
    flour_bal_before = next(b for b in bal_before if b["item_id"] == flour["id"])
    assert flour_bal_before["display_quantity"] == 100.0

    # Post the purchase
    post_res = client.post(f"/api/purchases/{po_data['id']}/post", headers=auth_headers)
    assert post_res.status_code == 200
    assert post_res.json()["status"] == "POSTED"

    # Duplicate post rejected
    dup_res = client.post(f"/api/purchases/{po_data['id']}/post", headers=auth_headers)
    assert dup_res.status_code == 400

    # Cancelling a posted purchase rejected
    cancel_posted = client.post(
        f"/api/purchases/{po_data['id']}/cancel",
        json={"reason": "Should not cancel posted receipt"},
        headers=auth_headers,
    )
    assert cancel_posted.status_code == 400

    # Verify balance = 160 kg and WAC updated: (100*45 + 60*65)/160 = 52.50/kg
    bal_after = client.get("/api/inventory/balances?item_type=RAW_MATERIAL", headers=auth_headers).json()
    flour_bal = next(b for b in bal_after if b["item_id"] == flour["id"])
    assert flour_bal["display_quantity"] == 160.0
    assert flour_bal["display_unit"] == "kg"
    assert abs(flour_bal["display_unit_cost"] - 52.5) < 0.01
    # Ledger returns newest rows first in display units (kg)
    ledger = client.get(f"/api/inventory/ledger?item_id={flour['id']}", headers=auth_headers).json()
    assert len(ledger) == 2
    assert ledger[0]["running_balance"] == 160.0
    assert ledger[-1]["running_balance"] == 100.0


def test_purchase_wac_across_different_prices(client, auth_headers):
    supplier, flour = _setup_supplier_and_flour(client, auth_headers)

    # Post purchase 1: 100 kg @ Rs.45/kg
    p1 = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "post_immediately": True,
            "items": [
                {
                    "material_type": "RAW_MATERIAL",
                    "material_id": flour["id"],
                    "quantity": 100,
                    "unit": "kg",
                    "unit_price": 45.0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert p1.status_code == 201

    # Post purchase 2: 100 kg @ Rs.55/kg -> WAC should be exactly Rs.50/kg
    p2 = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "post_immediately": True,
            "items": [
                {
                    "material_type": "RAW_MATERIAL",
                    "material_id": flour["id"],
                    "quantity": 100,
                    "unit": "kg",
                    "unit_price": 55.0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert p2.status_code == 201

    bal = client.get("/api/inventory/balances?item_type=RAW_MATERIAL", headers=auth_headers).json()
    flour_bal = next(b for b in bal if b["item_id"] == flour["id"])
    assert flour_bal["display_quantity"] == 200.0
    assert abs(flour_bal["display_unit_cost"] - 50.0) < 0.01


def test_cancel_draft_purchase(client, auth_headers):
    supplier, flour = _setup_supplier_and_flour(client, auth_headers)
    po = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "post_immediately": False,
            "items": [
                {
                    "material_type": "RAW_MATERIAL",
                    "material_id": flour["id"],
                    "quantity": 25,
                    "unit": "kg",
                    "unit_price": 40.0,
                }
            ],
        },
        headers=auth_headers,
    ).json()

    cancelled = client.post(
        f"/api/purchases/{po['id']}/cancel",
        json={"reason": "Wrong supplier selected"},
        headers=auth_headers,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"
    assert cancelled.json()["cancellation_reason"] == "Wrong supplier selected"


def test_stock_reconciliation_ok_and_mismatch(client, auth_headers, db_session):
    supplier, flour = _setup_supplier_and_flour(client, auth_headers)
    client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "post_immediately": True,
            "items": [
                {
                    "material_type": "RAW_MATERIAL",
                    "material_id": flour["id"],
                    "quantity": 50,
                    "unit": "kg",
                    "unit_price": 45.0,
                }
            ],
        },
        headers=auth_headers,
    )

    rec_ok = client.get("/api/inventory/reconciliation", headers=auth_headers).json()
    flour_rec = next(r for r in rec_ok if r["item_id"] == flour["id"])
    assert flour_rec["status"] == "OK"
    assert flour_rec["difference"] == 0.0

    # Tamper StockBalance directly to verify reconciliation catches cache drift
    sb = (
        db_session.query(StockBalance)
        .filter(StockBalance.item_type == "RAW_MATERIAL", StockBalance.item_id == flour["id"])
        .first()
    )
    assert sb is not None
    sb.current_quantity = Decimal("12345.0000")
    db_session.commit()

    rec_bad = client.get("/api/inventory/reconciliation", headers=auth_headers).json()
    flour_rec_bad = next(r for r in rec_bad if r["item_id"] == flour["id"])
    assert flour_rec_bad["status"] == "MISMATCH"
    assert flour_rec_bad["difference"] != 0.0


def test_phase3_rbac_blocks_salesman(client, salesman_headers):
    assert client.get("/api/purchases", headers=salesman_headers).status_code == 403
    assert client.get("/api/production-runs", headers=salesman_headers).status_code == 403
    assert client.get("/api/inventory/balances", headers=salesman_headers).status_code == 403
    assert client.get("/api/reports/production", headers=salesman_headers).status_code == 403
