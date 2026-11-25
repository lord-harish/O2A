"""Phase 4 Credit Notes (Financial vs Sales Return), Reports, Exports (.xlsx/.csv/.pdf/.zip) & Reconciliation tests."""

from datetime import date
from decimal import Decimal
from io import BytesIO
from zipfile import ZipFile

from openpyxl import load_workbook

from app.models.company_settings import CompanySettings
from app.models.stock_balance import StockBalance


def test_credit_notes_financial_vs_sales_return_and_reports(client, auth_headers, salesman_headers, db_session):
    db_session.add(
        CompanySettings(
            id="settings-p4-cn",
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

    cust_tn = client.post(
        "/api/customers",
        json={"customer_code": "CUS-TN", "name": "TN Buyer", "type": "RETAILER", "state": "Tamil Nadu", "gstin": "33AABCU9603R1ZP"},
        headers=auth_headers,
    ).json()
    cust_ka = client.post(
        "/api/customers",
        json={"customer_code": "CUS-KA", "name": "KA Buyer", "type": "DISTRIBUTOR", "state": "Karnataka"},
        headers=auth_headers,
    ).json()

    prod = client.post(
        "/api/products",
        json={"product_code": "MUR-200", "name": "Murukku", "pack_size_value": 200, "pack_size_unit": "g", "selling_price": 50.0, "gst_rate": 5.0},
        headers=auth_headers,
    ).json()
    client.post(
        "/api/stock/movements",
        json={"item_type": "FINISHED_GOOD", "item_id": prod["id"], "movement_type": "OPENING_STOCK", "quantity": 200, "unit": "packet", "unit_cost": 30.0},
        headers=auth_headers,
    )

    # Order 1 (TN B2B CGST+SGST): 100 pkts = 5250, dispatched
    so1 = client.post("/api/orders", json={"customer_id": cust_tn["id"], "submit": True, "items": [{"product_id": prod["id"], "quantity": 100}]}, headers=salesman_headers).json()
    client.post(f"/api/orders/{so1['id']}/approve", headers=auth_headers)
    inv1 = client.post("/api/invoices", json={"sales_order_id": so1["id"]}, headers=auth_headers).json()
    client.post("/api/dispatches", json={"invoice_id": inv1["id"], "post_immediately": True}, headers=auth_headers)

    # Order 2 (KA B2C IGST): 40 pkts = 2100, dispatched
    so2 = client.post("/api/orders", json={"customer_id": cust_ka["id"], "submit": True, "items": [{"product_id": prod["id"], "quantity": 40}]}, headers=salesman_headers).json()
    client.post(f"/api/orders/{so2['id']}/approve", headers=auth_headers)
    inv2 = client.post("/api/invoices", json={"sales_order_id": so2["id"]}, headers=auth_headers).json()
    client.post("/api/dispatches", json={"invoice_id": inv2["id"], "post_immediately": True}, headers=auth_headers)

    # FG on hand now = 200 - 100 - 40 = 60
    fg_before = client.get("/api/stock/finished-goods", headers=auth_headers).json()[0]["on_hand"]
    assert fg_before == 60.0

    # Financial Credit Note on inv1 for taxable 1000 (= 1050 total): reduces AR WITHOUT moving stock
    cn_fin = client.post(
        "/api/credit-notes",
        json={"invoice_id": inv1["id"], "credit_type": "FINANCIAL", "reason": "Rate rebate", "taxable_amount": 1000, "restock_items": False, "post_immediately": True},
        headers=auth_headers,
    )
    assert cn_fin.status_code == 201
    assert cn_fin.json()["total_amount"] == 1050.0
    assert client.get(f"/api/invoices/{inv1['id']}", headers=auth_headers).json()["outstanding_amount"] == 4200.0
    assert client.get("/api/stock/finished-goods", headers=auth_headers).json()[0]["on_hand"] == 60.0

    # Sales Return Credit Note on inv2 (full 2100, restock_items=True): marks inv2 CREDITED & restores +40 FG packets!
    cn_ret = client.post(
        "/api/credit-notes",
        json={"invoice_id": inv2["id"], "credit_type": "SALES_RETURN", "reason": "Full consignment returned", "restock_items": True, "post_immediately": True},
        headers=auth_headers,
    )
    assert cn_ret.status_code == 201
    inv2_after = client.get(f"/api/invoices/{inv2['id']}", headers=auth_headers).json()
    assert inv2_after["status"] == "CREDITED"
    assert inv2_after["outstanding_amount"] == 0.0
    assert client.get("/api/stock/finished-goods", headers=auth_headers).json()[0]["on_hand"] == 100.0

    # GST Outward report verifies B2B & B2C + CGST/SGST & IGST
    gst = client.get("/api/reports/gst/outward", headers=auth_headers).json()
    assert gst["summary"]["invoice_count"] == 2
    assert gst["summary"]["cgst"] == 125.0
    assert gst["summary"]["sgst"] == 125.0
    assert gst["summary"]["igst"] == 100.0  # 40 * 50 = 2000 taxable @ 5% IGST

    # Test Excel (.xlsx), CSV, PDF & 12-File Monthly Audit Package ZIP
    xlsx_res = client.get("/api/reports/sales?export=xlsx", headers=auth_headers)
    assert xlsx_res.status_code == 200
    assert "spreadsheetml" in xlsx_res.headers["content-type"]
    wb = load_workbook(BytesIO(xlsx_res.content))
    assert wb.active is not None

    today = date.today()
    zip_res = client.get(f"/api/reports/audit-package?year={today.year}&month={today.month}", headers=auth_headers)
    assert zip_res.status_code == 200
    assert zip_res.headers["content-type"] == "application/zip"
    with ZipFile(BytesIO(zip_res.content)) as zf:
        names = zf.namelist()
        assert len(names) == 24  # 12 xlsx + 12 pdf
        assert "01_Sales_Register.xlsx" in names
        assert "12_Audit_Summary.pdf" in names

    # Reconciliation healthy & catches stock drift if StockBalance tampered
    rec_ok = client.get("/api/reconciliation", headers=auth_headers).json()
    assert rec_ok["healthy"] is True

    sb = db_session.query(StockBalance).first()
    sb.current_quantity = Decimal("999.0000")
    db_session.commit()

    rec_bad = client.get("/api/reconciliation", headers=auth_headers).json()
    assert rec_bad["healthy"] is False
    assert rec_bad["overall_status"] == "Action Required"
