"""Product master API tests."""


def test_create_product(client, auth_headers):
    payload = {
        "product_code": "MUR-200",
        "name": "Murukku",
        "category": "Snacks",
        "pack_size_value": 200,
        "pack_size_unit": "g",
        "selling_price": 50.0,
        "gst_rate": 5.0,
        "hsn_code": "19059040",
    }
    res = client.post("/api/products", json=payload, headers=auth_headers)
    assert res.status_code == 201
    data = res.json()
    assert data["product_code"] == "MUR-200"
    assert data["pack_size"] == "200 g"
    assert data["selling_price"] == 50.0

    # Price history entry should also exist
    prices_res = client.get(f"/api/products/{data['id']}/prices", headers=auth_headers)
    assert prices_res.status_code == 200
    assert len(prices_res.json()) == 1


def test_create_product_duplicate_code(client, auth_headers):
    payload = {
        "product_code": "DUP-01",
        "name": "Item 1",
        "selling_price": 40.0,
        "gst_rate": 5.0,
    }
    assert client.post("/api/products", json=payload, headers=auth_headers).status_code == 201
    res2 = client.post("/api/products", json=payload, headers=auth_headers)
    assert res2.status_code == 409


def test_create_product_negative_price_rejected(client, auth_headers):
    payload = {
        "product_code": "NEG-01",
        "name": "Bad Price Product",
        "selling_price": -10.0,
        "gst_rate": 5.0,
    }
    res = client.post("/api/products", json=payload, headers=auth_headers)
    assert res.status_code == 422


def test_list_products(client, auth_headers):
    client.post(
        "/api/products",
        json={"product_code": "MIX-100", "name": "Mixture", "selling_price": 60.0, "gst_rate": 5.0},
        headers=auth_headers,
    )
    res = client.get("/api/products", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["total"] >= 1
