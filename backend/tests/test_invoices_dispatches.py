"""GST invoice, PDF generation, dispatch stock movement, and role authorization tests."""


def _create_approved_order(client, auth_headers, salesman_headers, qty=10, stock=50):
    cust = client.post(
        "/api/customers",
        json={
            "customer_code": "CUS-INV-1",
            "name": "Invoice Customer",
            "type": "RETAILER",
            "state": "Tamil Nadu",
            "gstin": "33AABCU9603R1ZP",
        },
        headers=auth_headers,
    ).json()
    prod = client.post(
        "/api/products",
        json={
            "product_code": "PRD-INV-1",
            "name": "Murukku",
            "pack_size_value": 200,
            "pack_size_unit": "g",
            "selling_price": 50.0,
            "gst_rate": 5.0,
            "hsn_code": "19059040",
        },
        headers=auth_headers,
    ).json()
    if stock > 0:
        client.post(
            "/api/stock/movements",
            json={
                "item_type": "FINISHED_GOOD",
                "item_id": prod["id"],
                "movement_type": "OPENING_STOCK",
                "quantity": stock,
                "unit": "packet",
            },
            headers=auth_headers,
        )
    order = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "submit": True,
            "items": [{"product_id": prod["id"], "quantity": qty}],
        },
        headers=salesman_headers,
    ).json()
    client.post(f"/api/orders/{order['id']}/approve", headers=auth_headers)
    return order, prod


def test_invoice_creation_pdf_and_dispatch_stock_reduction(
    client, auth_headers, salesman_headers, production_headers
):
    order, prod = _create_approved_order(client, auth_headers, salesman_headers, qty=20, stock=50)

    # Production user cannot create invoice
    assert (
        client.post(
            "/api/invoices",
            json={"sales_order_id": order["id"]},
            headers=production_headers,
        ).status_code
        == 403
    )

    # Admin posts invoice
    inv_res = client.post(
        "/api/invoices",
        json={"sales_order_id": order["id"]},
        headers=auth_headers,
    )
    assert inv_res.status_code == 201
    inv = inv_res.json()
    assert inv["invoice_number"].startswith("INV/2026-27/")
    assert inv["status"] == "POSTED"

    # PDF downloads cleanly
    pdf_res = client.get(f"/api/invoices/{inv['id']}/pdf", headers=auth_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content[:4] == b"%PDF"

    # Shared tokenized PDF also works
    shared_res = client.get(f"/api/invoices/shared/{inv['share_token']}/pdf")
    assert shared_res.status_code == 200
    assert shared_res.content[:4] == b"%PDF"

    # Posted invoice cannot be deleted
    assert client.delete(f"/api/invoices/{inv['id']}", headers=auth_headers).status_code == 405

    # Dispatch reduces stock from 50 -> 30
    dsp_res = client.post(
        "/api/dispatches",
        json={"invoice_id": inv["id"], "post_immediately": True},
        headers=auth_headers,
    )
    assert dsp_res.status_code == 201
    assert dsp_res.json()["status"] == "POSTED"

    # Duplicate dispatch blocked
    dup_dsp = client.post(
        "/api/dispatches",
        json={"invoice_id": inv["id"], "post_immediately": True},
        headers=auth_headers,
    )
    assert dup_dsp.status_code == 400

    # Verify remaining stock is 30
    stock = client.get("/api/stock/finished-goods", headers=auth_headers).json()
    mur_stock = [s for s in stock if s["product_id"] == prod["id"]][0]
    assert mur_stock["on_hand"] == 30.0
    assert mur_stock["available"] == 30.0

    # Cannot cancel invoice after dispatch
    cancel_res = client.post(
        f"/api/invoices/{inv['id']}/cancel",
        json={"reason": "Attempt post-dispatch cancel"},
        headers=auth_headers,
    )
    assert cancel_res.status_code == 400
