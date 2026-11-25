"""Phase 4 Payments, Multi-Invoice Allocations, Reversals, Statements & Ageing tests."""

from datetime import date, timedelta
from decimal import Decimal

from app.models.company_settings import CompanySettings


def _setup_customers_and_two_invoices(client, auth_headers, salesman_headers, db_session, *, inv_date=None):
    db_session.add(
        CompanySettings(
            id="settings-p4-pay",
            company_name="O2A Foods Pvt. Ltd.",
            company_state="Tamil Nadu",
            company_state_code="33",
            company_gstin="33AABCO1234F1Z5",
            invoice_prefix="INV",
            financial_year="2026-27",
            production_variance_tolerance=Decimal("3.00"),
            default_payment_terms_days=30,
        )
    )
    db_session.commit()

    cust_a = client.post(
        "/api/customers",
        json={"customer_code": "CUS-A", "name": "Retailer A", "type": "RETAILER", "state": "Tamil Nadu", "gstin": "33AABCU9603R1ZP"},
        headers=auth_headers,
    ).json()
    cust_b = client.post(
        "/api/customers",
        json={"customer_code": "CUS-B", "name": "Distributor B", "type": "DISTRIBUTOR", "state": "Karnataka", "gstin": "29AABCU9603R1ZP"},
        headers=auth_headers,
    ).json()

    prod = client.post(
        "/api/products",
        json={"product_code": "MUR-200", "name": "Murukku", "pack_size_value": 200, "pack_size_unit": "g", "selling_price": 50.0, "gst_rate": 5.0},
        headers=auth_headers,
    ).json()

    client.post(
        "/api/stock/movements",
        json={"item_type": "FINISHED_GOOD", "item_id": prod["id"], "movement_type": "OPENING_STOCK", "quantity": 500, "unit": "packet", "unit_cost": 30.0},
        headers=auth_headers,
    )

    def _make_invoice(cust_id: str, qty: int):
        order = client.post(
            "/api/orders",
            json={"customer_id": cust_id, "submit": True, "items": [{"product_id": prod["id"], "quantity": qty}]},
            headers=salesman_headers,
        ).json()
        assert client.post(f"/api/orders/{order['id']}/approve", headers=auth_headers).status_code == 200
        payload = {"sales_order_id": order["id"]}
        if inv_date is not None:
            payload["invoice_date"] = inv_date.isoformat()
        res = client.post("/api/invoices", json=payload, headers=auth_headers)
        assert res.status_code == 201
        return res.json()

    # Invoice 1: 150 * 52.5 = 7875.00 ; Invoice 2: 80 * 52.5 = 4200.00
    inv1 = _make_invoice(cust_a["id"], 150)
    inv2 = _make_invoice(cust_a["id"], 80)
    inv_other = _make_invoice(cust_b["id"], 40)
    return cust_a, cust_b, inv1, inv2, inv_other


def test_partial_multi_invoice_unallocated_and_reversal_flow(client, auth_headers, salesman_headers, db_session):
    cust_a, _, inv1, inv2, inv_other = _setup_customers_and_two_invoices(client, auth_headers, salesman_headers, db_session)

    # Validation checks: zero/negative rejected (422), cross-customer rejected (400), over-allocation rejected (400)
    assert client.post("/api/payments", json={"customer_id": cust_a["id"], "amount": 0, "payment_method": "CASH"}, headers=auth_headers).status_code == 422
    assert client.post("/api/payments", json={"customer_id": cust_a["id"], "amount": -100, "payment_method": "CASH"}, headers=auth_headers).status_code == 422

    cross_cust = client.post(
        "/api/payments",
        json={"customer_id": cust_a["id"], "amount": 1000, "payment_method": "UPI", "allocations": [{"invoice_id": inv_other["id"], "allocated_amount": 500}]},
        headers=auth_headers,
    )
    assert cross_cust.status_code == 400

    over_alloc = client.post(
        "/api/payments",
        json={"customer_id": cust_a["id"], "amount": 500, "payment_method": "UPI", "allocations": [{"invoice_id": inv1["id"], "allocated_amount": 800}]},
        headers=auth_headers,
    )
    assert over_alloc.status_code == 400

    # 1. Partial payment on inv1 (4000 / 7875 -> 3875 remaining, PARTIALLY_PAID)
    p1 = client.post(
        "/api/payments",
        json={
            "customer_id": cust_a["id"],
            "amount": 4000,
            "payment_method": "BANK_TRANSFER",
            "reference_number": "UTR001",
            "post_immediately": True,
            "allocations": [{"invoice_id": inv1["id"], "allocated_amount": 4000}],
        },
        headers=auth_headers,
    )
    assert p1.status_code == 201
    assert p1.json()["unallocated_amount"] == 0.0

    inv1_after = client.get(f"/api/invoices/{inv1['id']}", headers=auth_headers).json()
    assert inv1_after["paid_amount"] == 4000.0
    assert inv1_after["outstanding_amount"] == 3875.0
    assert inv1_after["payment_status"] == "PARTIALLY_PAID"

    # 2. Multi-invoice unallocated advance (10000), saved as DRAFT first (doesn't reduce AR yet)
    p_draft = client.post(
        "/api/payments",
        json={"customer_id": cust_a["id"], "amount": 8075, "payment_method": "UPI", "post_immediately": False, "allocations": []},
        headers=auth_headers,
    ).json()
    assert p_draft["status"] == "DRAFT"

    # AR before posting p_draft: inv1 (3875) + inv2 (4200) = 8075
    ar_before = client.get(f"/api/receivables?customer_id={cust_a['id']}", headers=auth_headers).json()
    assert ar_before["total_outstanding"] == 8075.0

    # Post p_draft -> unallocated list includes it -> allocate across BOTH remaining invoices (3875 + 4200 = 8075)
    assert client.post(f"/api/payments/{p_draft['id']}/post", headers=auth_headers).status_code == 200
    unalloc = client.get(f"/api/payments/unallocated?customer_id={cust_a['id']}", headers=auth_headers).json()
    assert any(p["id"] == p_draft["id"] and p["unallocated_amount"] == 8075.0 for p in unalloc["items"])

    # Over-allocating beyond invoice outstanding rejected
    assert client.post(
        f"/api/payments/{p_draft['id']}/allocate",
        json={"allocations": [{"invoice_id": inv1["id"], "allocated_amount": 5000}]},
        headers=auth_headers,
    ).status_code == 400

    alloc_res = client.post(
        f"/api/payments/{p_draft['id']}/allocate",
        json={
            "allocations": [
                {"invoice_id": inv1["id"], "allocated_amount": 3875},
                {"invoice_id": inv2["id"], "allocated_amount": 4200},
            ]
        },
        headers=auth_headers,
    )
    assert alloc_res.status_code == 200
    assert alloc_res.json()["unallocated_amount"] == 0.0

    assert client.get(f"/api/invoices/{inv1['id']}", headers=auth_headers).json()["payment_status"] == "PAID"
    assert client.get(f"/api/invoices/{inv2['id']}", headers=auth_headers).json()["payment_status"] == "PAID"

    # 3. Payment reversal preserves record & restores outstanding balance
    rev = client.post(
        f"/api/payments/{p_draft['id']}/cancel",
        json={"reason": "Cheque returned"},
        headers=auth_headers,
    )
    assert rev.status_code == 200
    assert rev.json()["status"] == "CANCELLED"
    assert client.get(f"/api/invoices/{inv1['id']}", headers=auth_headers).json()["outstanding_amount"] == 3875.0

    # 4. Customer statement shows debits & active credits cleanly
    stmt = client.get(f"/api/receivables/customers/{cust_a['id']}/statement", headers=auth_headers).json()
    assert stmt["closing_balance"] == 8075.0
    assert len(stmt["entries"]) == 3  # inv1 + inv2 + p1


def test_receivable_ageing_all_five_buckets_and_rbac(client, auth_headers, salesman_headers, db_session):
    base_date = date(2026, 6, 1)
    cust_a, _, _, _, _ = _setup_customers_and_two_invoices(
        client, auth_headers, salesman_headers, db_session, inv_date=base_date
    )
    # Due date = 2026-07-01 (30 day terms). Outstanding = 7875 + 4200 = 12075
    # Current (age <= 0): as_of = 2026-06-15
    a_curr = client.get(f"/api/receivables/ageing?as_of_date=2026-06-15&customer_id={cust_a['id']}", headers=auth_headers).json()
    assert a_curr["grand_total"]["current"] == 12075.0

    # 1-30 days overdue: as_of = 2026-07-15 (age=14)
    a_30 = client.get(f"/api/receivables/ageing?as_of_date=2026-07-15&customer_id={cust_a['id']}", headers=auth_headers).json()
    assert a_30["grand_total"]["days_1_30"] == 12075.0

    # 31-60 days overdue: as_of = 2026-08-15 (age=45)
    a_60 = client.get(f"/api/receivables/ageing?as_of_date=2026-08-15&customer_id={cust_a['id']}", headers=auth_headers).json()
    assert a_60["grand_total"]["days_31_60"] == 12075.0

    # 61-90 days overdue: as_of = 2026-09-10 (age=71)
    a_90 = client.get(f"/api/receivables/ageing?as_of_date=2026-09-10&customer_id={cust_a['id']}", headers=auth_headers).json()
    assert a_90["grand_total"]["days_61_90"] == 12075.0

    # 90+ days overdue: as_of = 2026-10-15 (age=106)
    a_90p = client.get(f"/api/receivables/ageing?as_of_date=2026-10-15&customer_id={cust_a['id']}", headers=auth_headers).json()
    assert a_90p["grand_total"]["days_90_plus"] == 12075.0

    # RBAC: salesman blocked from payments, receivables, credit notes, reconciliation
    assert client.get("/api/payments", headers=salesman_headers).status_code == 403
    assert client.get("/api/receivables", headers=salesman_headers).status_code == 403
    assert client.get("/api/reconciliation", headers=salesman_headers).status_code == 403
