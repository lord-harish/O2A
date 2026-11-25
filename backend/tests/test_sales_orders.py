"""Sales order lifecycle, stock reservation, and authorization tests."""


def _setup_customer_and_product(client, auth_headers, stock_qty: float = 100.0):
    cust = client.post(
        "/api/customers",
        json={
            "customer_code": "CUS-ORD-1",
            "name": "Retailer Test",
            "type": "RETAILER",
            "state": "Tamil Nadu",
        },
        headers=auth_headers,
    ).json()

    prod = client.post(
        "/api/products",
        json={
            "product_code": "MUR-TEST",
            "name": "Murukku",
            "pack_size_value": 200,
            "pack_size_unit": "g",
            "selling_price": 50.0,
            "gst_rate": 5.0,
            "hsn_code": "19059040",
        },
        headers=auth_headers,
    ).json()

    if stock_qty > 0:
        client.post(
            "/api/stock/movements",
            json={
                "item_type": "FINISHED_GOOD",
                "item_id": prod["id"],
                "movement_type": "OPENING_STOCK",
                "quantity": stock_qty,
                "unit": "packet",
            },
            headers=auth_headers,
        )
    return cust, prod


def test_order_create_submit_approve_and_reject(
    client, auth_headers, salesman_headers
):
    cust, prod = _setup_customer_and_product(client, auth_headers, stock_qty=100)

    # Salesman creates & submits order
    res = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "submit": True,
            "items": [{"product_id": prod["id"], "quantity": 10}],
        },
        headers=salesman_headers,
    )
    assert res.status_code == 201
    order = res.json()
    assert order["status"] == "SUBMITTED"
    assert order["order_number"].startswith("SO-")

    # Salesman cannot approve
    assert (
        client.post(f"/api/orders/{order['id']}/approve", headers=salesman_headers).status_code
        == 403
    )

    # Admin approves
    app_res = client.post(f"/api/orders/{order['id']}/approve", headers=auth_headers)
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "APPROVED"

    # Second order can be rejected with reason
    res2 = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "submit": True,
            "items": [{"product_id": prod["id"], "quantity": 5}],
        },
        headers=salesman_headers,
    )
    order2_id = res2.json()["id"]
    rej_res = client.post(
        f"/api/orders/{order2_id}/reject",
        json={"reason": "Customer requested cancellation"},
        headers=auth_headers,
    )
    assert rej_res.status_code == 200
    assert rej_res.json()["status"] == "REJECTED"
    assert rej_res.json()["rejection_reason"] == "Customer requested cancellation"


def test_inactive_customer_and_invalid_quantity_rejected(client, auth_headers, salesman_headers):
    cust, prod = _setup_customer_and_product(client, auth_headers, stock_qty=50)

    # Negative quantity rejected
    bad_qty = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "items": [{"product_id": prod["id"], "quantity": -5}],
        },
        headers=salesman_headers,
    )
    assert bad_qty.status_code == 422

    # Deactivate customer -> rejected
    client.patch(
        f"/api/customers/{cust['id']}/status",
        json={"is_active": False},
        headers=auth_headers,
    )
    bad_cust = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "items": [{"product_id": prod["id"], "quantity": 5}],
        },
        headers=salesman_headers,
    )
    assert bad_cust.status_code == 400


def test_competing_orders_prevent_over_commitment(client, auth_headers, salesman_headers):
    cust, prod = _setup_customer_and_product(client, auth_headers, stock_qty=100)

    o1 = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "submit": True,
            "items": [{"product_id": prod["id"], "quantity": 60}],
        },
        headers=salesman_headers,
    ).json()

    o2 = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "submit": True,
            "items": [{"product_id": prod["id"], "quantity": 60}],
        },
        headers=salesman_headers,
    ).json()

    assert client.post(f"/api/orders/{o1['id']}/approve", headers=auth_headers).status_code == 200

    # Only 40 available after o1 reserved 60 -> o2 approval blocked!
    chk = client.get(f"/api/orders/{o2['id']}/stock-check", headers=auth_headers).json()
    assert chk["all_sufficient"] is False
    assert chk["items"][0]["available"] == 40.0
    assert chk["items"][0]["shortage"] == 20.0

    assert client.post(f"/api/orders/{o2['id']}/approve", headers=auth_headers).status_code == 400


def test_order_retains_historical_price(client, auth_headers, salesman_headers):
    cust, prod = _setup_customer_and_product(client, auth_headers, stock_qty=50)
    order = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "submit": True,
            "items": [{"product_id": prod["id"], "quantity": 10}],
        },
        headers=salesman_headers,
    ).json()
    assert order["items"][0]["unit_price"] == 50.0

    # Increase product price to 55
    client.put(
        f"/api/products/{prod['id']}",
        json={"name": "Murukku", "selling_price": 55.0},
        headers=auth_headers,
    )
    fetched = client.get(f"/api/orders/{order['id']}", headers=auth_headers).json()
    assert fetched["items"][0]["unit_price"] == 50.0
