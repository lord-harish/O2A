"""Phase 3 BOM activation, Production Run workflow, Costing, Variance & Reports tests."""

from decimal import Decimal

from app.models.company_settings import CompanySettings


def _seed_production_setup(client, auth_headers, db_session, *, flour_kg=100.0, oil_l=30.0, pouch_pcs=500.0):
    db_session.add(
        CompanySettings(
            id="settings-test-p3",
            company_name="O2A Test Foods",
            company_state="Tamil Nadu",
            company_state_code="33",
            company_gstin="33AABCO1234F1Z5",
            invoice_prefix="INV",
            financial_year="2026-27",
            production_variance_tolerance=Decimal("3.00"),
        )
    )
    db_session.commit()

    prod = client.post(
        "/api/products",
        json={
            "product_code": "MUR-200",
            "name": "Murukku",
            "pack_size_value": 200,
            "pack_size_unit": "g",
            "selling_price": 50.0,
            "gst_rate": 5.0,
        },
        headers=auth_headers,
    ).json()

    flour = client.post(
        "/api/raw-materials",
        json={"material_code": "RM-FLR", "name": "Flour", "base_unit": "g", "reorder_level": 10000},
        headers=auth_headers,
    ).json()

    oil = client.post(
        "/api/raw-materials",
        json={"material_code": "RM-OIL", "name": "Cooking Oil", "base_unit": "ml", "reorder_level": 5000},
        headers=auth_headers,
    ).json()

    pouch = client.post(
        "/api/packaging-materials",
        json={"material_code": "PKG-PCH", "name": "200 g Pouch", "base_unit": "piece", "reorder_level": 100},
        headers=auth_headers,
    ).json()

    sup = client.post(
        "/api/suppliers",
        json={"supplier_code": "SUP-P3", "name": "Bulk Supplier", "state": "Tamil Nadu"},
        headers=auth_headers,
    ).json()

    # Receive opening materials via posted purchase so WAC is exact
    po = client.post(
        "/api/purchases",
        json={
            "supplier_id": sup["id"],
            "post_immediately": True,
            "items": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": flour_kg, "unit": "kg", "unit_price": 45.0},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "quantity": oil_l, "unit": "L", "unit_price": 140.0},
                {"material_type": "PACKAGING", "material_id": pouch["id"], "quantity": pouch_pcs, "unit": "piece", "unit_price": 2.5},
            ],
        },
        headers=auth_headers,
    )
    assert po.status_code == 201

    bom = client.post(
        "/api/boms",
        json={
            "bom_code": "BOM-MUR-TEST",
            "product_id": prod["id"],
            "batch_size": 1,
            "batch_unit": "packet",
            "expected_output": 200,
            "output_unit": "packet",
            "items": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": 40, "unit": "kg"},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "quantity": 10, "unit": "L"},
                {"material_type": "PACKAGING", "material_id": pouch["id"], "quantity": 200, "unit": "piece"},
            ],
        },
        headers=auth_headers,
    ).json()

    return prod, bom, flour, oil, pouch


def test_bom_activate_and_deactivate_endpoints(client, auth_headers, db_session):
    _, bom, _, _, _ = _seed_production_setup(client, auth_headers, db_session)

    deact = client.post(f"/api/boms/{bom['id']}/deactivate", headers=auth_headers)
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    act = client.post(f"/api/boms/{bom['id']}/activate", headers=auth_headers)
    assert act.status_code == 200
    assert act.json()["is_active"] is True


def test_multi_batch_production_scaling_variance_and_cancel(client, auth_headers, db_session):
    prod, bom, flour, oil, pouch = _seed_production_setup(
        client, auth_headers, db_session, flour_kg=200.0, oil_l=60.0, pouch_pcs=1000.0
    )

    # Create 2-batch DRAFT production run -> planned flour=80kg, oil=20L, pouch=400pcs, expected_output=400
    run_res = client.post(
        "/api/production-runs",
        json={
            "product_id": prod["id"],
            "bom_id": bom["id"],
            "batch_count": 2,
            "actual_good_output": 396,
            "wastage_output": 4,
            "labour_cost": 2000,
            "gas_cost": 800,
            "power_cost": 200,
            "other_overhead": 0,
            "consumptions": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "actual_quantity": 80, "damaged_quantity": 0, "unit": "kg"},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "actual_quantity": 21.0, "damaged_quantity": 0, "unit": "L"},  # +5% flagged
                {"material_type": "PACKAGING", "material_id": pouch["id"], "actual_quantity": 396, "damaged_quantity": 4, "unit": "piece", "wastage_reason": "Sealing defect"},
            ],
        },
        headers=auth_headers,
    )
    assert run_res.status_code == 201
    run = run_res.json()
    assert run["status"] == "DRAFT"
    assert run["planned_output"] == 400.0
    assert run["yield_percentage"] == 99.0
    assert run["yield_variance_pct"] == -1.0
    assert run["yield_flagged"] is False

    # Update draft run (add other_overhead=100)
    upd = client.put(
        f"/api/production-runs/{run['id']}",
        json={"other_overhead": 100},
        headers=auth_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["total_overhead_cost"] == 3100.0

    # Post the production run
    post_res = client.post(f"/api/production-runs/{run['id']}/post", headers=auth_headers)
    assert post_res.status_code == 200
    posted = post_res.json()
    assert posted["status"] == "POSTED"

    # Editing posted run is forbidden
    edit_posted = client.put(
        f"/api/production-runs/{run['id']}",
        json={"other_overhead": 999},
        headers=auth_headers,
    )
    assert edit_posted.status_code == 400

    # Check variance & cost detail endpoints
    var_res = client.get(f"/api/production-runs/{run['id']}/variance", headers=auth_headers)
    assert var_res.status_code == 200
    oil_var = next(i for i in var_res.json()["items"] if i["material_id"] == oil["id"])
    assert oil_var["planned_quantity"] == 20.0
    assert oil_var["variance_percentage"] == 5.0
    assert oil_var["is_flagged"] is True

    cost_res = client.get(f"/api/production-runs/{run['id']}/cost", headers=auth_headers)
    assert cost_res.status_code == 200
    assert cost_res.json()["valuation_method"] == "Weighted Average Cost"

    # Check reports & CSV/PDF export
    for rpt in ("production", "variance", "cost", "stock"):
        json_r = client.get(f"/api/reports/{rpt}", headers=auth_headers)
        assert json_r.status_code == 200
        assert len(json_r.json()["items"]) >= 1

        csv_r = client.get(f"/api/reports/{rpt}?export=csv", headers=auth_headers)
        assert csv_r.status_code == 200
        assert "text/csv" in csv_r.headers["content-type"]

        pdf_r = client.get(f"/api/reports/{rpt}?export=pdf", headers=auth_headers)
        assert pdf_r.status_code == 200
        assert pdf_r.headers["content-type"] == "application/pdf"
        assert pdf_r.content.startswith(b"%PDF")

    # Cancel posted production run -> stock balances must restore cleanly
    cancel_res = client.post(
        f"/api/production-runs/{run['id']}/cancel",
        json={"reason": "Wrong batch entry"},
        headers=auth_headers,
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    balances = client.get("/api/inventory/balances", headers=auth_headers).json()
    flour_b = next(b for b in balances if b["item_id"] == flour["id"])
    oil_b = next(b for b in balances if b["item_id"] == oil["id"])
    pouch_b = next(b for b in balances if b["item_id"] == pouch["id"])
    mur_b = next(b for b in balances if b["item_id"] == prod["id"])
    assert flour_b["display_quantity"] == 200.0
    assert oil_b["display_quantity"] == 60.0
    assert pouch_b["display_quantity"] == 1000.0
    assert mur_b["display_quantity"] == 0.0


def test_insufficient_stock_blocks_production_post_atomically(client, auth_headers, db_session):
    # Only 25 kg flour on hand, batch requires 40 kg
    prod, bom, flour, oil, pouch = _seed_production_setup(
        client, auth_headers, db_session, flour_kg=25.0, oil_l=30.0, pouch_pcs=500.0
    )

    run = client.post(
        "/api/production-runs",
        json={
            "product_id": prod["id"],
            "bom_id": bom["id"],
            "batch_count": 1,
            "actual_good_output": 200,
            "consumptions": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "actual_quantity": 40, "unit": "kg"},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "actual_quantity": 10, "unit": "L"},
                {"material_type": "PACKAGING", "material_id": pouch["id"], "actual_quantity": 200, "unit": "piece"},
            ],
        },
        headers=auth_headers,
    ).json()

    ledger_before = client.get("/api/inventory/ledger", headers=auth_headers).json()
    post_res = client.post(f"/api/production-runs/{run['id']}/post", headers=auth_headers)
    assert post_res.status_code == 400
    assert "Insufficient stock" in post_res.json()["detail"]

    # Confirm zero partial movements were created
    ledger_after = client.get("/api/inventory/ledger", headers=auth_headers).json()
    assert len(ledger_after) == len(ledger_before)
