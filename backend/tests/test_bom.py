"""BOM master API tests."""


def _seed_bom_dependencies(client, auth_headers):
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
        json={"material_code": "RM-FLR", "name": "Flour", "base_unit": "g", "reorder_level": 1000},
        headers=auth_headers,
    ).json()

    pouch = client.post(
        "/api/packaging-materials",
        json={"material_code": "PKG-PCH", "name": "200g Pouch", "base_unit": "piece", "reorder_level": 500},
        headers=auth_headers,
    ).json()

    return prod, flour, pouch


def test_create_bom_and_versioning(client, auth_headers):
    prod, flour, pouch = _seed_bom_dependencies(client, auth_headers)
    payload = {
        "bom_code": "BOM-MUR-V1",
        "product_id": prod["id"],
        "batch_size": 50,
        "batch_unit": "kg",
        "expected_output": 200,
        "output_unit": "packet",
        "items": [
            {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": 40, "unit": "kg"},
            {"material_type": "PACKAGING", "material_id": pouch["id"], "quantity": 200, "unit": "piece"},
        ],
    }
    res = client.post("/api/boms", json=payload, headers=auth_headers)
    assert res.status_code == 201
    bom = res.json()
    assert bom["version"] == 1
    assert bom["is_active"] is True
    assert len(bom["items"]) == 2

    # Create v2: v1 should become inactive
    v2_res = client.post(f"/api/boms/{bom['id']}/version", headers=auth_headers)
    assert v2_res.status_code == 201
    v2 = v2_res.json()
    assert v2["version"] == 2
    assert v2["is_active"] is True

    v1_after = client.get(f"/api/boms/{bom['id']}", headers=auth_headers).json()
    assert v1_after["is_active"] is False


def test_create_bom_negative_quantity_rejected(client, auth_headers):
    prod, flour, _ = _seed_bom_dependencies(client, auth_headers)
    payload = {
        "bom_code": "BOM-NEG",
        "product_id": prod["id"],
        "batch_size": 50,
        "batch_unit": "kg",
        "expected_output": 200,
        "output_unit": "packet",
        "items": [
            {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": -5, "unit": "kg"},
        ],
    }
    res = client.post("/api/boms", json=payload, headers=auth_headers)
    assert res.status_code == 422


def test_create_bom_invalid_unit_rejected(client, auth_headers):
    prod, flour, _ = _seed_bom_dependencies(client, auth_headers)
    payload = {
        "bom_code": "BOM-UNIT",
        "product_id": prod["id"],
        "batch_size": 50,
        "batch_unit": "kg",
        "expected_output": 200,
        "output_unit": "packet",
        "items": [
            {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": 10, "unit": "invalid_unit"},
        ],
    }
    res = client.post("/api/boms", json=payload, headers=auth_headers)
    assert res.status_code == 422


def test_create_bom_product_required(client, auth_headers):
    _, flour, _ = _seed_bom_dependencies(client, auth_headers)
    payload = {
        "bom_code": "BOM-NOPROD",
        "batch_size": 50,
        "batch_unit": "kg",
        "expected_output": 200,
        "output_unit": "packet",
        "items": [
            {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": 10, "unit": "kg"},
        ],
    }
    res = client.post("/api/boms", json=payload, headers=auth_headers)
    assert res.status_code == 422
