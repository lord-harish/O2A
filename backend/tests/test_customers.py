"""Customer master API tests."""


def test_create_customer(client, auth_headers):
    payload = {
        "customer_code": "CUS-100",
        "name": "Test Retailer",
        "type": "RETAILER",
        "phone": "9444111222",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "gstin": "33AABCU9603R1ZP",
    }
    res = client.post("/api/customers", json=payload, headers=auth_headers)
    assert res.status_code == 201
    data = res.json()
    assert data["customer_code"] == "CUS-100"
    assert data["is_active"] is True


def test_create_customer_duplicate_code(client, auth_headers):
    payload = {
        "customer_code": "CUS-101",
        "name": "First Customer",
        "type": "RETAILER",
        "city": "Chennai",
    }
    res1 = client.post("/api/customers", json=payload, headers=auth_headers)
    assert res1.status_code == 201

    payload2 = {
        "customer_code": "CUS-101",
        "name": "Second Customer",
        "type": "DISTRIBUTOR",
        "city": "Madurai",
    }
    res2 = client.post("/api/customers", json=payload2, headers=auth_headers)
    assert res2.status_code == 409


def test_create_customer_invalid_gstin(client, auth_headers):
    payload = {
        "customer_code": "CUS-102",
        "name": "Bad GSTIN Store",
        "type": "RETAILER",
        "gstin": "INVALIDGSTIN",
    }
    res = client.post("/api/customers", json=payload, headers=auth_headers)
    assert res.status_code == 422


def test_list_update_and_deactivate_customer(client, auth_headers):
    create_res = client.post(
        "/api/customers",
        json={"customer_code": "CUS-103", "name": "Distributor X", "type": "DISTRIBUTOR", "city": "Salem"},
        headers=auth_headers,
    )
    customer_id = create_res.json()["id"]

    list_res = client.get("/api/customers?search=Distributor", headers=auth_headers)
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    update_res = client.put(
        f"/api/customers/{customer_id}",
        json={"name": "Distributor X Updated", "city": "Erode"},
        headers=auth_headers,
    )
    assert update_res.status_code == 200
    assert update_res.json()["name"] == "Distributor X Updated"

    status_res = client.patch(
        f"/api/customers/{customer_id}/status",
        json={"is_active": False},
        headers=auth_headers,
    )
    assert status_res.status_code == 200
    assert status_res.json()["is_active"] is False
