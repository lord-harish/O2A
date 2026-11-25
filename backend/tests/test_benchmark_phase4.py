"""Complete 4-Phase Integrated O2A Benchmark Acceptance Test (Sections 51-59 & 73)."""

from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO
from zipfile import ZipFile

from app.models.company_settings import CompanySettings


def test_complete_four_phase_benchmark_workflow(
    client, auth_headers, production_headers, salesman_headers, accountant_headers, db_session
):
    today = date.today()
    db_session.add(
        CompanySettings(
            id="settings-benchmark-p4",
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

    # Master Data
    murukku = client.post(
        "/api/products",
        json={"product_code": "MUR-200", "name": "Murukku", "pack_size_value": 200, "pack_size_unit": "g", "selling_price": 50.0, "gst_rate": 5.0, "hsn_code": "19059040"},
        headers=auth_headers,
    ).json()
    flour = client.post("/api/raw-materials", json={"material_code": "RM-001", "name": "Flour", "base_unit": "g", "reorder_level": 50000}, headers=auth_headers).json()
    oil = client.post("/api/raw-materials", json={"material_code": "RM-002", "name": "Cooking Oil", "base_unit": "ml", "reorder_level": 20000}, headers=auth_headers).json()
    spice = client.post("/api/raw-materials", json={"material_code": "RM-003", "name": "Salt and Spice Mix", "base_unit": "g", "reorder_level": 5000}, headers=auth_headers).json()
    pouch = client.post("/api/packaging-materials", json={"material_code": "PKG-001", "name": "200 g Pouch", "base_unit": "piece", "reorder_level": 1000}, headers=auth_headers).json()
    carton = client.post("/api/packaging-materials", json={"material_code": "PKG-003", "name": "Carton", "base_unit": "piece", "reorder_level": 200}, headers=auth_headers).json()
    sup_flour = client.post("/api/suppliers", json={"supplier_code": "SUP-001", "name": "Flour Mill Supplies", "state": "Tamil Nadu"}, headers=auth_headers).json()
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

    # Step 1: Opening Stock
    for p in [
        {"item_type": "RAW_MATERIAL", "item_id": flour["id"], "movement_type": "OPENING_STOCK", "quantity": 100, "unit": "kg", "unit_cost": 45.0},
        {"item_type": "RAW_MATERIAL", "item_id": oil["id"], "movement_type": "OPENING_STOCK", "quantity": 30, "unit": "L", "unit_cost": 140.0},
        {"item_type": "RAW_MATERIAL", "item_id": spice["id"], "movement_type": "OPENING_STOCK", "quantity": 5, "unit": "kg", "unit_cost": 200.0},
        {"item_type": "PACKAGING", "item_id": pouch["id"], "movement_type": "OPENING_STOCK", "quantity": 500, "unit": "piece", "unit_cost": 2.5},
        {"item_type": "PACKAGING", "item_id": carton["id"], "movement_type": "OPENING_STOCK", "quantity": 30, "unit": "piece", "unit_cost": 15.0},
        {"item_type": "FINISHED_GOOD", "item_id": murukku["id"], "movement_type": "OPENING_STOCK", "quantity": 50, "unit": "packet", "unit_cost": 30.0},
    ]:
        assert client.post("/api/stock/movements", json=p, headers=auth_headers).status_code == 201

    # Step 2: Purchase +60 kg Flour @ Rs.45/kg -> Flour = 160 kg
    assert client.post(
        "/api/purchases",
        json={"supplier_id": sup_flour["id"], "post_immediately": True, "items": [{"material_type": "RAW_MATERIAL", "material_id": flour["id"], "quantity": 60, "unit": "kg", "unit_price": 45.0}]},
        headers=production_headers,
    ).status_code == 201

    # Step 3: Production Run (1 batch Murukku 200g) -> 188 good pkts, 6 damaged pouches, 9 cartons, 10.5 L oil, Labour 1200, Gas 600
    draft_run = client.post(
        "/api/production-runs",
        json={
            "product_id": murukku["id"],
            "bom_id": bom["id"],
            "batch_count": 1,
            "actual_good_output": 188,
            "wastage_output": 12,
            "labour_cost": 1200,
            "gas_cost": 600,
            "consumptions": [
                {"material_type": "RAW_MATERIAL", "material_id": flour["id"], "actual_quantity": 40, "unit": "kg"},
                {"material_type": "RAW_MATERIAL", "material_id": oil["id"], "actual_quantity": 10.5, "unit": "L"},
                {"material_type": "RAW_MATERIAL", "material_id": spice["id"], "actual_quantity": 1.2, "unit": "kg"},
                {"material_type": "PACKAGING", "material_id": pouch["id"], "actual_quantity": 188, "damaged_quantity": 6, "unit": "piece"},
                {"material_type": "PACKAGING", "material_id": carton["id"], "actual_quantity": 9, "unit": "piece"},
            ],
        },
        headers=production_headers,
    ).json()
    run = client.post(f"/api/production-runs/{draft_run['id']}/post", headers=production_headers).json()
    assert run["yield_variance_pct"] == -6.0 and run["yield_flagged"] is True
    assert run["total_production_cost"] == 5930.0 and run["cost_per_packet"] == 31.54

    # Step 4: Retailer A Order (150 pkts) -> Approve -> Invoice (7875) -> Dispatch -> 88 FG remaining
    retailer_a = client.post("/api/customers", json={"customer_code": "CUS-001", "name": "Retailer A", "type": "RETAILER", "state": "Tamil Nadu", "gstin": "33AABCU9603R1ZP"}, headers=auth_headers).json()
    distributor_b = client.post("/api/customers", json={"customer_code": "CUS-002", "name": "Distributor B", "type": "DISTRIBUTOR", "state": "Karnataka", "gstin": "29AABCU9603R1ZP"}, headers=auth_headers).json()

    order_a = client.post("/api/orders", json={"customer_id": retailer_a["id"], "submit": True, "items": [{"product_id": murukku["id"], "quantity": 150}]}, headers=salesman_headers).json()
    assert order_a["grand_total"] == 7875.0
    assert client.post(f"/api/orders/{order_a['id']}/approve", headers=auth_headers).status_code == 200
    inv_a = client.post("/api/invoices", json={"sales_order_id": order_a["id"]}, headers=auth_headers).json()
    assert inv_a["cgst_amount"] == 187.5 and inv_a["sgst_amount"] == 187.5 and inv_a["grand_total"] == 7875.0
    assert client.post("/api/dispatches", json={"invoice_id": inv_a["id"], "post_immediately": True}, headers=auth_headers).status_code == 201
    assert client.get("/api/stock/finished-goods", headers=auth_headers).json()[0]["on_hand"] == 88.0

    # Step 5: Distributor B Order (120 pkts) -> Shortage 32
    order_b = client.post("/api/orders", json={"customer_id": distributor_b["id"], "submit": True, "items": [{"product_id": murukku["id"], "quantity": 120}]}, headers=salesman_headers).json()
    chk_b = client.get(f"/api/orders/{order_b['id']}/stock-check", headers=auth_headers).json()
    assert chk_b["all_sufficient"] is False and chk_b["items"][0]["shortage"] == 32.0

    # Step 6: Retailer A pays Rs.4,000 against Rs.7,875 -> Outstanding Rs.3,875, PARTIALLY_PAID
    pay = client.post(
        "/api/payments",
        json={
            "customer_id": retailer_a["id"],
            "amount": 4000,
            "payment_method": "UPI",
            "reference_number": "UPI-RETA-4000",
            "post_immediately": True,
            "allocations": [{"invoice_id": inv_a["id"], "allocated_amount": 4000}],
        },
        headers=auth_headers,
    )
    assert pay.status_code == 201

    inv_a_after = client.get(f"/api/invoices/{inv_a['id']}", headers=auth_headers).json()
    assert inv_a_after["outstanding_amount"] == 3875.0
    assert inv_a_after["payment_status"] == "PARTIALLY_PAID"

    # Verify Receivables & Ageing (Current today, 1-30 at due+10)
    ar = client.get("/api/receivables", headers=accountant_headers).json()
    assert ar["total_collected"] == 4000.0
    assert ar["total_outstanding"] == 3875.0

    age_curr = client.get(f"/api/receivables/ageing?as_of_date={today.isoformat()}", headers=accountant_headers).json()
    assert age_curr["grand_total"]["current"] == 3875.0
    age_1_30 = client.get(f"/api/receivables/ageing?as_of_date={(today + timedelta(days=40)).isoformat()}", headers=accountant_headers).json()
    assert age_1_30["grand_total"]["days_1_30"] == 3875.0

    # Verify Owner Dashboard live DB numbers
    owner = client.get("/api/dashboard/owner", headers=accountant_headers).json()
    assert owner["sales"]["today_sales"] == 7875.0
    assert owner["receivables"]["total_outstanding"] == 3875.0
    assert owner["receivables"]["total_collected"] == 4000.0
    assert owner["inventory"]["finished_goods_on_hand"] == 88.0
    assert owner["production"]["today_good_output"] == 188.0
    assert owner["production"]["avg_cost_per_packet"] == 31.54
    assert owner["production"]["product_margins"][0]["margin_per_packet"] == 18.46
    assert owner["audit"]["healthy"] is True

    # Verify all reports & Monthly Audit Summary + ZIP package
    assert client.get("/api/reports/sales", headers=accountant_headers).json()["summary"]["gross_total"] == 7875.0
    assert client.get("/api/reports/gst/outward", headers=accountant_headers).json()["summary"]["total_gst"] == 375.0
    assert client.get("/api/reports/purchases", headers=accountant_headers).json()["summary"]["total_purchase_value"] == 2700.0
    assert client.get("/api/reports/payments", headers=accountant_headers).json()["summary"]["total_collected"] == 4000.0
    cost_rep = client.get("/api/reports/production/cost", headers=accountant_headers).json()["items"]
    assert cost_rep[0]["cost_per_packet"] == 31.54 and cost_rep[0]["margin_per_packet"] == 18.46

    me = client.get(f"/api/reconciliation/month-end?year={today.year}&month={today.month}&record_audit=true", headers=accountant_headers).json()
    assert me["ready_for_audit"] is True
    assert me["status_label"] == "Ready for Audit"

    pkg = client.get(f"/api/reports/audit-package?year={today.year}&month={today.month}", headers=accountant_headers)
    assert pkg.status_code == 200
    with ZipFile(BytesIO(pkg.content)) as zf:
        assert len(zf.namelist()) == 24
