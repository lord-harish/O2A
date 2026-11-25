"""Exact Phase 3 Internship Benchmark Acceptance Test + Phase 2 Continuity (Sections 61 & 62)."""

from decimal import Decimal

from app.models.company_settings import CompanySettings


def test_phase3_benchmark_end_to_end_and_sales_continuity(client, auth_headers, production_headers, salesman_headers, db_session):
    # Company settings: Tamil Nadu, 3% tolerance
    db_session.add(
        CompanySettings(
            id="settings-benchmark-p3",
            company_name="O2A Foods Pvt. Ltd.",
            company_state="Tamil Nadu",
            company_state_code="33",
            company_gstin="33AABCO1234F1Z5",
            invoice_prefix="INV",
            financial_year="2026-27",
            production_variance_tolerance=Decimal("3.00"),
        )
    )
    db_session.commit()

    # Master setup
    murukku = client.post(
        "/api/products",
        json={
            "product_code": "MUR-200",
            "name": "Murukku",
            "pack_size_value": 200,
            "pack_size_unit": "g",
            "selling_price": 50.0,
            "gst_rate": 5.0,
            "hsn_code": "19059040",
        },
        headers=auth_headers,
    ).json()

    flour = client.post(
        "/api/raw-materials",
        json={"material_code": "RM-001", "name": "Flour", "base_unit": "g", "reorder_level": 50000},
        headers=auth_headers,
    ).json()
    oil = client.post(
        "/api/raw-materials",
        json={"material_code": "RM-002", "name": "Cooking Oil", "base_unit": "ml", "reorder_level": 20000},
        headers=auth_headers,
    ).json()
    spice = client.post(
        "/api/raw-materials",
        json={"material_code": "RM-003", "name": "Salt and Spice Mix", "base_unit": "g", "reorder_level": 5000},
        headers=auth_headers,
    ).json()
    pouch = client.post(
        "/api/packaging-materials",
        json={"material_code": "PKG-001", "name": "200 g Pouch", "base_unit": "piece", "reorder_level": 1000},
        headers=auth_headers,
    ).json()
    carton = client.post(
        "/api/packaging-materials",
        json={"material_code": "PKG-003", "name": "Carton", "base_unit": "piece", "reorder_level": 200},
        headers=auth_headers,
    ).json()

    sup_flour = client.post(
        "/api/suppliers",
        json={"supplier_code": "SUP-001", "name": "Flour Mill Supplies", "state": "Tamil Nadu"},
        headers=auth_headers,
    ).json()

    bom = client.post(
        "/api/boms",
        json={
            "bom_code": "BOM-MUR-200-V1",
            "product_id": murukku["id"],
            "batch_size": 1,
            "batch_unit": "packet",
            "expected_output": 200,
            "output_unit": "packet",
            "items": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": 40, "unit": "kg"},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "quantity": 10, "unit": "L"},
                {"material_type": "RAW_MATERIAL", "material_id": spice["id"], "quantity": 1.2, "unit": "kg"},
                {"material_type": "PACKAGING", "material_id": pouch["id"], "quantity": 200, "unit": "piece"},
                {"material_type": "PACKAGING", "material_id": carton["id"], "quantity": 10, "unit": "piece"},
            ],
        },
        headers=auth_headers,
    ).json()

    # Opening Stock via opening stock movements (unit_cost in submitted unit: kg / L / piece / packet)
    for payload in [
        {"item_type": "RAW_MATERIAL", "item_id": flour["id"], "movement_type": "OPENING_STOCK", "quantity": 100, "unit": "kg", "unit_cost": 45.0},
        {"item_type": "RAW_MATERIAL", "item_id": oil["id"], "movement_type": "OPENING_STOCK", "quantity": 30, "unit": "L", "unit_cost": 140.0},
        {"item_type": "RAW_MATERIAL", "item_id": spice["id"], "movement_type": "OPENING_STOCK", "quantity": 5, "unit": "kg", "unit_cost": 200.0},
        {"item_type": "PACKAGING", "item_id": pouch["id"], "movement_type": "OPENING_STOCK", "quantity": 500, "unit": "piece", "unit_cost": 2.5},
        {"item_type": "PACKAGING", "item_id": carton["id"], "movement_type": "OPENING_STOCK", "quantity": 30, "unit": "piece", "unit_cost": 15.0},
        {"item_type": "FINISHED_GOOD", "item_id": murukku["id"], "movement_type": "OPENING_STOCK", "quantity": 50, "unit": "packet", "unit_cost": 30.0},
    ]:
        r = client.post("/api/stock/movements", json=payload, headers=auth_headers)
        assert r.status_code == 201

    # Step 1: Purchase Flour +60 kg @ Rs.45/kg -> Flour = 160 kg @ Rs.45/kg
    po = client.post(
        "/api/purchases",
        json={
            "supplier_id": sup_flour["id"],
            "post_immediately": True,
            "items": [
                {
                    "material_type": "RAW_MATERIAL",
                    "material_id": flour["id"],
                    "quantity": 60,
                    "unit": "kg",
                    "unit_price": 45.0,
                }
            ],
        },
        headers=production_headers,
    )
    assert po.status_code == 201

    # Step 2 & 3: Record Production Run (1 batch Murukku 200 g) and Post
    run_res = client.post(
        "/api/production-runs",
        json={
            "product_id": murukku["id"],
            "bom_id": bom["id"],
            "batch_count": 1,
            "actual_good_output": 188,
            "wastage_output": 12,
            "labour_cost": 1200,
            "gas_cost": 600,
            "power_cost": 0,
            "other_overhead": 0,
            "consumptions": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "actual_quantity": 40, "damaged_quantity": 0, "unit": "kg"},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "actual_quantity": 10.5, "damaged_quantity": 0, "unit": "L"},
                {"material_type": "RAW_MATERIAL", "material_id": spice["id"], "actual_quantity": 1.2, "damaged_quantity": 0, "unit": "kg"},
                {"material_type": "PACKAGING", "material_id": pouch["id"], "actual_quantity": 188, "damaged_quantity": 6, "unit": "piece", "wastage_reason": "Damaged during sealing"},
                {"material_type": "PACKAGING", "material_id": carton["id"], "actual_quantity": 9, "damaged_quantity": 0, "unit": "piece"},
            ],
        },
        headers=production_headers,
    )
    assert run_res.status_code == 201
    draft_run = run_res.json()

    post_run = client.post(f"/api/production-runs/{draft_run['id']}/post", headers=production_headers)
    assert post_run.status_code == 200
    run = post_run.json()

    # Exact Section 61 Variance assertions
    assert run["planned_output"] == 200.0
    assert run["actual_good_output"] == 188.0
    assert run["yield_percentage"] == 94.0
    assert run["yield_variance_pct"] == -6.0
    assert run["yield_flagged"] is True

    by_mat = {c["material_id"]: c for c in run["consumptions"]}
    assert by_mat[flour["id"]]["variance_percentage"] == 0.0
    assert by_mat[flour["id"]]["is_flagged"] is False

    assert by_mat[oil["id"]]["variance_percentage"] == 5.0
    assert by_mat[oil["id"]]["is_flagged"] is True

    assert by_mat[spice["id"]]["variance_percentage"] == 0.0
    assert by_mat[spice["id"]]["is_flagged"] is False

    assert by_mat[pouch["id"]]["total_consumed"] == 194.0
    assert by_mat[pouch["id"]]["variance_percentage"] == -3.0
    assert by_mat[pouch["id"]]["is_flagged"] is False  # within <= 3% threshold

    assert by_mat[carton["id"]]["variance_percentage"] == -10.0
    assert by_mat[carton["id"]]["is_flagged"] is True

    # Exact Section 61 Costing assertions:
    # Flour 1800 + Oil 1470 + Spice 240 = 3510 RM; Pouch 485 + Carton 135 = 620 Pkg; Overhead = 1800 -> Total = 5930.00
    assert run["total_material_cost"] == 3510.0
    assert run["total_packaging_cost"] == 620.0
    assert run["total_overhead_cost"] == 1800.0
    assert run["total_production_cost"] == 5930.0
    assert run["cost_per_packet"] == 31.54

    # Exact Closing Balances
    balances = client.get("/api/inventory/balances", headers=auth_headers).json()
    bmap = {b["item_id"]: b for b in balances}
    assert bmap[flour["id"]]["display_quantity"] == 120.0
    assert bmap[oil["id"]]["display_quantity"] == 19.5
    assert bmap[spice["id"]]["display_quantity"] == 3.8
    assert bmap[pouch["id"]]["display_quantity"] == 306.0
    assert bmap[carton["id"]]["display_quantity"] == 21.0
    assert bmap[murukku["id"]]["display_quantity"] == 238.0

    # Stock reconciliation clean
    rec = client.get("/api/inventory/reconciliation", headers=auth_headers).json()
    assert all(r["status"] == "OK" for r in rec)

    # Section 62 Continuity into Phase 2 Sales & Dispatch
    retailer_a = client.post(
        "/api/customers",
        json={"customer_code": "CUS-001", "name": "Retailer A", "type": "RETAILER", "state": "Tamil Nadu", "gstin": "33AABCU9603R1ZP"},
        headers=auth_headers,
    ).json()
    distributor_b = client.post(
        "/api/customers",
        json={"customer_code": "CUS-002", "name": "Distributor B", "type": "DISTRIBUTOR", "state": "Karnataka", "gstin": "29AABCU9603R1ZP"},
        headers=auth_headers,
    ).json()

    order_a = client.post(
        "/api/orders",
        json={"customer_id": retailer_a["id"], "submit": True, "items": [{"product_id": murukku["id"], "quantity": 150}]},
        headers=salesman_headers,
    ).json()
    assert order_a["grand_total"] == 7875.0

    assert client.post(f"/api/orders/{order_a['id']}/approve", headers=auth_headers).status_code == 200
    inv_a = client.post("/api/invoices", json={"sales_order_id": order_a["id"]}, headers=auth_headers).json()
    assert client.post("/api/dispatches", json={"invoice_id": inv_a["id"], "post_immediately": True}, headers=auth_headers).status_code == 201

    # Remaining FG after Retailer A dispatch = 238 - 150 = 88 packets
    fg_list = client.get("/api/stock/finished-goods", headers=auth_headers).json()
    assert fg_list[0]["on_hand"] == 88.0

    # Distributor B requests 120 packets -> Shortage = 32 packets
    order_b = client.post(
        "/api/orders",
        json={"customer_id": distributor_b["id"], "submit": True, "items": [{"product_id": murukku["id"], "quantity": 120}]},
        headers=salesman_headers,
    ).json()
    chk_b = client.get(f"/api/orders/{order_b['id']}/stock-check", headers=auth_headers).json()
    assert chk_b["all_sufficient"] is False
    assert chk_b["items"][0]["available"] == 88.0
    assert chk_b["items"][0]["shortage"] == 32.0
