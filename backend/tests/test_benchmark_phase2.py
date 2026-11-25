"""Exact Phase 2 Internship Benchmark Acceptance Test (Sections 33, 34, 51)."""


def test_phase2_benchmark_scenario(client, auth_headers, salesman_headers):
    # Setup Retailer A (Tamil Nadu), Distributor B (Karnataka), and Murukku 200 g (₹50, 5% GST)
    retailer_a = client.post(
        "/api/customers",
        json={
            "customer_code": "CUS-001",
            "name": "Retailer A",
            "type": "RETAILER",
            "state": "Tamil Nadu",
            "gstin": "33AABCU9603R1ZP",
        },
        headers=auth_headers,
    ).json()

    distributor_b = client.post(
        "/api/customers",
        json={
            "customer_code": "CUS-002",
            "name": "Distributor B",
            "type": "DISTRIBUTOR",
            "state": "Karnataka",
            "gstin": "29AABCU9603R1ZP",
        },
        headers=auth_headers,
    ).json()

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

    # Initial state: 238 packets of Murukku 200 g
    client.post(
        "/api/stock/movements",
        json={
            "item_type": "FINISHED_GOOD",
            "item_id": murukku["id"],
            "movement_type": "OPENING_STOCK",
            "quantity": 238,
            "unit": "packet",
        },
        headers=auth_headers,
    )

    # Step 1: Salesman creates Retailer A order for 150 packets
    order_a = client.post(
        "/api/orders",
        json={
            "customer_id": retailer_a["id"],
            "submit": True,
            "items": [{"product_id": murukku["id"], "quantity": 150}],
        },
        headers=salesman_headers,
    ).json()
    assert order_a["taxable_value"] == 7500.0
    assert order_a["cgst_amount"] == 187.5
    assert order_a["sgst_amount"] == 187.5
    assert order_a["igst_amount"] == 0.0
    assert order_a["grand_total"] == 7875.0

    # Step 2: Admin verifies stock (Available=238, Requested=150) & approves
    chk_a = client.get(f"/api/orders/{order_a['id']}/stock-check", headers=auth_headers).json()
    assert chk_a["all_sufficient"] is True
    assert chk_a["items"][0]["available"] == 238.0
    assert chk_a["items"][0]["requested"] == 150.0

    assert client.post(f"/api/orders/{order_a['id']}/approve", headers=auth_headers).status_code == 200

    # Step 3: Admin generates GST Invoice
    inv_a = client.post(
        "/api/invoices",
        json={"sales_order_id": order_a["id"]},
        headers=auth_headers,
    ).json()
    assert inv_a["taxable_value"] == 7500.0
    assert inv_a["cgst_amount"] == 187.5
    assert inv_a["sgst_amount"] == 187.5
    assert inv_a["grand_total"] == 7875.0

    # Step 4: Admin dispatches 150 packets -> 238 - 150 = 88 packets left
    dsp_a = client.post(
        "/api/dispatches",
        json={"invoice_id": inv_a["id"], "post_immediately": True},
        headers=auth_headers,
    )
    assert dsp_a.status_code == 201

    fg_stock = client.get("/api/stock/finished-goods", headers=auth_headers).json()
    mur_stock = [s for s in fg_stock if s["product_id"] == murukku["id"]][0]
    assert mur_stock["on_hand"] == 88.0
    assert mur_stock["available"] == 88.0

    # Step 5: Salesman creates Distributor B order for 120 packets (inter-state IGST)
    order_b = client.post(
        "/api/orders",
        json={
            "customer_id": distributor_b["id"],
            "submit": True,
            "items": [{"product_id": murukku["id"], "quantity": 120}],
        },
        headers=salesman_headers,
    ).json()
    assert order_b["taxable_value"] == 6000.0
    assert order_b["cgst_amount"] == 0.0
    assert order_b["sgst_amount"] == 0.0
    assert order_b["igst_amount"] == 300.0
    assert order_b["grand_total"] == 6300.0

    # Stock check flags exact shortage of 32 packets
    chk_b = client.get(f"/api/orders/{order_b['id']}/stock-check", headers=auth_headers).json()
    assert chk_b["all_sufficient"] is False
    assert chk_b["items"][0]["available"] == 88.0
    assert chk_b["items"][0]["requested"] == 120.0
    assert chk_b["items"][0]["shortage"] == 32.0

    # Approval blocked to prevent negative stock
    app_b = client.post(f"/api/orders/{order_b['id']}/approve", headers=auth_headers)
    assert app_b.status_code == 400
    assert "Shortage 32" in app_b.json()["detail"]
