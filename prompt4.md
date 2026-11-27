# O2A — Order to Audit
## Phase 4 Development Prompt
### Payments + Receivables + GST Reports + Audit Reports + Owner Dashboard + Final Integration

You are continuing development of **O2A — Order to Audit**, the Order-to-Audit system for a small packaged South Indian snacks manufacturer.

Phase 1, Phase 2 and Phase 3 have already been implemented.

**DO NOT rewrite the existing application.**

Phase 4 is the final major development phase.

The goal is to integrate every existing module into one complete business workflow:

```text
Sales Order
    ↓
Admin Approval
    ↓
GST Invoice
    ↓
Dispatch
    ↓
Finished Goods Stock
    ↓
Payment
    ↓
Receivable
    ↓
Collection
    ↓
Outstanding / Ageing
    ↓
Monthly Audit Reports
```

At the same time:

```text
Purchase
    ↓
Raw Material Stock
    ↓
BOM
    ↓
Production
    ↓
Finished Goods
    ↓
Costing
    ↓
Variance
```

Both loops must now feed the final reporting and audit layer.

---

# 1. PHASE 4 OBJECTIVES

Implement:

1. Payment recording
2. Customer receivables
3. Outstanding balances
4. Invoice-level payment allocation
5. Customer-level balance
6. Receivable ageing
7. Payment history
8. GST outward-supply summary
9. Sales register
10. Purchase register
11. Stock summary
12. Stock ledger report
13. Production report
14. Production variance report
15. Costing report
16. Monthly audit dashboard
17. Owner dashboard
18. Audit trail viewer
19. Invoice cancellation / credit-note foundation
20. Report exports
21. Final benchmark end-to-end workflow
22. Final regression testing
23. Final documentation
24. Final deployment readiness

---

# 2. CRITICAL RULE

Do not create separate calculations for dashboards and reports.

Reports must derive from the same underlying transaction data.

For example:

```text
Invoice
    ↓
Sales Register

Invoice
    ↓
GST Report

Invoice
    ↓
Receivable

Invoice
    ↓
Payment Allocation

Invoice
    ↓
Outstanding

Dispatch
    ↓
Finished Goods Stock Ledger
```

There should be one source of truth.

---

# 3. EXISTING MODULES TO INTEGRATE

Phase 4 must integrate:

### Phase 1

```text
Authentication
Users
Roles
Customers
Products
Raw Materials
Packaging
Suppliers
BOM
Audit Logs
```

### Phase 2

```text
Sales Orders
Order Approval
GST Tax Calculation
Invoices
Invoice Items
Dispatch
Finished Goods Stock
```

### Phase 3

```text
Purchases
Raw Material Stock
Inventory Ledger
BOM
Production Runs
Actual Consumption
Yield Variance
Material Variance
Production Costing
Cost Per Packet
```

Do not duplicate any of these systems.

---

# 4. PAYMENT MODULE

Implement a complete payment recording module.

The problem statement requires payments received to be recorded against invoices and used to determine customer outstanding balances.

Create:

```text
payments
--------
id
payment_number
customer_id
payment_date
amount
payment_method
reference_number
bank/cash_account
notes
status
created_by
created_at
updated_at
```

Payment methods:

```text
CASH
BANK_TRANSFER
UPI
CHEQUE
CARD
OTHER
```

Payment status:

```text
DRAFT
POSTED
CANCELLED
```

Only POSTED payments affect receivables.

---

# 5. PAYMENT ALLOCATION

A payment must be allocatable against one or more invoices.

Create:

```text
payment_allocations
-------------------
id
payment_id
invoice_id
allocated_amount
allocated_at
```

Example:

```text
Payment:
₹4,000

Invoice:
INV-2026-000001
Outstanding:
₹7,875

Allocation:
₹4,000
```

Remaining:

```text
₹3,875
```

---

# 6. SUPPORT MULTIPLE INVOICES

Do not assume one payment belongs to exactly one invoice.

Example:

```text
Payment:
₹10,000

Invoice A:
₹6,000
Allocated: ₹6,000

Invoice B:
₹4,000
Allocated: ₹4,000
```

Remaining unapplied amount:

```text
₹0
```

The system must prevent:

```text
allocated amount > payment amount
```

and:

```text
allocated amount > invoice outstanding
```

---

# 7. CUSTOMER RECEIVABLE CALCULATION

Customer outstanding should be calculated from transactions.

Conceptually:

```text
Outstanding
=
Posted Invoice Amount
-
Allocated Posted Payments
-
Valid Credit Notes
```

Do not maintain an editable customer balance.

Example:

```text
Retailer A

Invoice:
₹7,875

Payment:
₹4,000

Outstanding:
₹3,875
```

---

# 8. INVOICE PAYMENT STATUS

Invoices should display:

```text
UNPAID
PARTIALLY_PAID
PAID
OVERDUE
CANCELLED
```

Example:

```text
Invoice:
₹7,875

Paid:
₹4,000

Outstanding:
₹3,875

Status:
PARTIALLY_PAID
```

If outstanding is zero:

```text
PAID
```

---

# 9. PAYMENT UI

Create:

```text
Payments
├── Payment List
├── Record Payment
├── Payment Details
└── Unallocated Payments
```

Payment entry:

```text
Customer
Payment Date
Amount
Payment Method
Reference Number
Notes
```

Then:

```text
Invoices with Outstanding Balance
----------------------------------
Invoice        Total       Outstanding
INV-0001       ₹7,875      ₹3,875
INV-0002       ₹4,500      ₹4,500

Allocate:
[ ₹3,875 ]
```

Allow partial allocation.

---

# 10. PAYMENT VALIDATION

Prevent:

```text
negative payment
zero payment
over-allocation
allocation to cancelled invoice
allocation to another customer's invoice
allocation beyond invoice outstanding
```

All validations must happen server-side.

---

# 11. CUSTOMER STATEMENT

Create customer statement.

Filters:

```text
Customer
Date From
Date To
```

Display:

```text
Date
Document
Description
Debit
Credit
Balance
```

Example:

```text
Retailer A

01 Nov   Invoice   INV-001   ₹7,875   -   ₹7,875
10 Nov   Payment   PAY-001   -         ₹4,000   ₹3,875
```

This becomes useful for the auditor and customer reconciliation.

---

# 12. RECEIVABLE AGEING

Implement receivable ageing.

Buckets:

```text
Current
1–30 days
31–60 days
61–90 days
90+ days
```

Use invoice due date.

If the existing invoice model has no due date, add:

```text
due_date
```

with a documented default payment term.

Do not silently invent a business rule.

Store payment terms/configuration where appropriate.

---

# 13. AGEING CALCULATION

For every outstanding invoice:

```text
age =
report_date - due_date
```

Categorize:

```text
age <= 0
→ Current

1–30
→ 1–30 days

31–60
→ 31–60 days

61–90
→ 61–90 days

>90
→ 90+ days
```

Only the outstanding amount should appear in ageing.

---

# 14. AGEING REPORT

Example:

```text
Receivable Ageing

Customer       Current   1-30   31-60   61-90   90+    Total
---------------------------------------------------------------
Retailer A     ₹0        ₹3,875 ₹0      ₹0      ₹0     ₹3,875
Distributor B  ₹5,000    ₹0     ₹0      ₹0      ₹0     ₹5,000
```

Include:

```text
Grand Total
```

---

# 15. SALES REGISTER

Implement the required sales register.

The problem statement requires monthly sales reports, including customer-wise and product-wise sales.

Filters:

```text
Date From
Date To
Customer
Product
Salesman
Invoice Status
GST Type
```

Columns:

```text
Invoice No.
Invoice Date
Customer
GSTIN
Product
Quantity
Rate
Taxable Value
CGST
SGST
IGST
Total
Salesman
Dispatch Status
Payment Status
```

---

# 16. CUSTOMER-WISE SALES

Provide aggregation:

```text
Customer
Total Invoices
Total Taxable Sales
CGST
SGST
IGST
Gross Sales
Paid
Outstanding
```

---

# 17. PRODUCT-WISE SALES

Show:

```text
Product
Quantity Sold
Taxable Sales
GST
Total Sales
```

Example:

```text
Murukku 200g

Quantity:
150 packets

Taxable Sales:
₹7,500

GST:
₹375

Total:
₹7,875
```

---

# 18. GST OUTWARD SUPPLY REPORT

Implement a GST summary report.

The problem statement specifically asks for a GST summary of outward supplies in a shape that maps to GSTR-1 / GSTR-3B.

This does NOT need to connect to the government GST API.

Create a structured report containing:

```text
GSTIN
Invoice Number
Invoice Date
Customer
Customer GSTIN
Place of Supply
Taxable Value
CGST
SGST
IGST
Total Tax
Invoice Total
```

Aggregate by:

```text
GST rate
Place of supply
Tax type
B2B/B2C classification where applicable
```

Clearly label this as:

```text
GST Reporting / Export
```

not an official government filing.

---

# 19. GST SUMMARY

Show:

```text
GST Summary

Taxable Sales
₹XX,XXX

CGST
₹X,XXX

SGST
₹X,XXX

IGST
₹X,XXX

Total GST
₹X,XXX

Gross Invoice Value
₹XX,XXX
```

Also provide invoice count.

---

# 20. PURCHASE REGISTER

Implement monthly purchase report.

Columns:

```text
Purchase No.
Date
Supplier
Material
Quantity
Unit
Rate
Taxable Amount
Tax
Total
Batch
Expiry
Status
```

Summary:

```text
Total Purchases
Taxable Purchases
Input Tax
Total Purchase Value
```

---

# 21. STOCK SUMMARY REPORT

The stock summary must integrate Phase 2 and Phase 3.

Show:

```text
Raw Materials
Packaging
Finished Goods
```

Columns:

```text
Item
Opening
Purchases
Production Issues
Production Wastage
Production Output
Sales Dispatch
Adjustments
Closing
```

The formula must remain:

```text
Opening
+ Receipts
- Issues
± Adjustments
= Closing
```

---

# 22. STOCK LEDGER REPORT

Reuse the Phase 3 ledger.

Add reporting filters:

```text
Item
Item Type
Date Range
Movement Type
Reference Type
Reference Number
```

Each movement must link to its source document.

Examples:

```text
Purchase
Production
Dispatch
Adjustment
Return
```

This is critical for audit traceability.

---

# 23. PRODUCTION REPORT

Use the Phase 3 production data.

Filters:

```text
Date
Product
BOM
Production Supervisor
Status
```

Columns:

```text
Production No.
Date
Product
BOM Version
Batches
Expected Output
Actual Good Output
Wastage
Yield %
Yield Variance
Total Cost
Cost/Packet
```

---

# 24. PRODUCTION VARIANCE REPORT

Display:

```text
Production No.
Product
Material
Planned
Actual
Variance
Variance %
Tolerance
Status
```

Highlight:

```text
NORMAL
WARNING
FLAGGED
```

Use the same variance calculation from Phase 3.

Do not create a separate calculation.

---

# 25. COST REPORT

Create a costing report.

Columns:

```text
Production
Product
Raw Material Cost
Packaging Cost
Labour
Gas/Power
Other Overhead
Total Cost
Good Output
Cost/Packet
Selling Price
Margin/Packet
Margin %
```

Margin:

```text
Selling Price - Cost Per Packet
```

Margin percentage:

```text
((Selling Price - Cost Per Packet) / Selling Price) × 100
```

Use Decimal arithmetic.

---

# 26. OWNER DASHBOARD

This is one of the major final features.

The problem statement says the owner should see a summary of today's orders, stock levels, variance alerts, cost per packet and outstanding dues.

Create:

```text
Owner Dashboard
```

Top cards:

```text
Today's Orders
Today's Sales
Outstanding
Collections
Production Today
Low Stock Items
Variance Alerts
Average Cost / Packet
```

---

# 27. OWNER DASHBOARD — SALES

Show:

```text
Today's Orders
Pending Approval
Approved
Invoiced
Dispatched
```

Example:

```text
Today's Orders
18

Pending Approval
4

Ready for Dispatch
6

Dispatched
8
```

---

# 28. OWNER DASHBOARD — INVENTORY

Show:

```text
Low Stock Raw Materials
Finished Goods Available
Production Today
```

Example:

```text
Low Stock

Cooking Oil
8.2 L remaining

Spice Mix
2.1 kg remaining
```

Do not hardcode low-stock thresholds.

Use item-level reorder levels where available.

---

# 29. OWNER DASHBOARD — VARIANCE

Show:

```text
Production Variance Alerts

3 High
5 Medium
```

Clicking an alert should open the production run.

Example:

```text
Murukku 200g
Oil Consumption +5%
Yield -6%
```

---

# 30. OWNER DASHBOARD — RECEIVABLES

Show:

```text
Total Outstanding
Current
1–30
31–60
61–90
90+
```

Example:

```text
Outstanding
₹48,250

Overdue
₹12,800
```

---

# 31. OWNER DASHBOARD — COSTING

Show:

```text
Product
Cost/Packet
Selling Price
Margin
```

Example:

```text
Murukku 200g

Cost:
₹31.54

Selling:
₹50

Margin:
₹18.46
```

Use actual calculated Phase 3 costing.

---

# 32. MONTHLY AUDIT DASHBOARD

Create a dedicated:

```text
Audit / Reports
```

page.

Allow the user to select:

```text
Month
Year
```

Then generate:

```text
Sales
GST
Purchases
Stock
Production
Variance
Costing
Payments
Outstanding
Ageing
```

---

# 33. MONTH-END SUMMARY

At the top show:

```text
Month:
November 2026

Sales:
₹XX,XXX

Purchases:
₹XX,XXX

Collections:
₹XX,XXX

Outstanding:
₹XX,XXX

Production:
XXX batches

Finished Goods Produced:
XXXX packets

Variance Alerts:
X
```

---

# 34. MONTH-END CLOSING CHECKS

Implement a month-end validation checklist.

Checks:

```text
All posted invoices have valid customers
All posted invoices have tax calculations
All dispatches have stock movements
All posted production runs have stock movements
All posted purchases have stock receipts
All payments are allocated or clearly marked unallocated
No negative stock
No stock reconciliation mismatch
No duplicate invoice numbers
No duplicate production numbers
No orphaned ledger movements
```

Display:

```text
Month-End Status
```

Example:

```text
✓ Sales reconciled
✓ GST reconciled
✓ Stock reconciled
✓ Production reconciled
✓ Payments reconciled

Ready for Audit
```

If something fails:

```text
⚠ Action Required
```

---

# 35. AUDIT TRAIL VIEWER

Create a read-only audit log interface.

Filters:

```text
Date
User
Action
Entity
Entity ID
```

Display:

```text
Timestamp
User
Action
Entity
Reference
Before
After
```

Example:

```text
25 Nov 2026 14:32
Admin User

INVOICE_POSTED

INV-2026-000001

Total:
₹7,875
```

---

# 36. AUDIT TRACEABILITY

From every major document, provide a traceability chain.

For example:

```text
Invoice
   ↓
Sales Order
   ↓
Dispatch
   ↓
Finished Goods Stock Movement
   ↓
Production Source
```

For production:

```text
Production Run
   ↓
BOM Version
   ↓
Raw Material Issue
   ↓
Stock Ledger
   ↓
Purchase Source
```

For payment:

```text
Payment
   ↓
Invoice
   ↓
Customer
```

This should make the application easy to audit.

---

# 37. INVOICE CANCELLATION

Posted invoices must not be deleted.

The technical requirements explicitly state:

> posted invoices are cancelled with a credit note, not deleted.

Implement a proper cancellation foundation.

Create:

```text
credit_notes
------------
id
credit_note_number
invoice_id
date
reason
taxable_amount
cgst
sgst
igst
total_amount
status
created_by
created_at
```

Statuses:

```text
DRAFT
POSTED
CANCELLED
```

---

# 38. CREDIT NOTE WORKFLOW

Workflow:

```text
Posted Invoice
      ↓
Request Cancellation / Credit Note
      ↓
Enter Reason
      ↓
Create Credit Note
      ↓
Reverse Financial Effect
      ↓
Reverse Stock only where business operation requires it
      ↓
Audit Log
```

Do not physically delete the original invoice.

The original invoice must remain visible with:

```text
CANCELLED / CREDITED
```

---

# 39. STOCK REVERSAL RULE

Do not automatically assume every credit note means goods returned.

Differentiate:

```text
Financial Credit Note
```

from:

```text
Sales Return
```

If a physical return is implemented:

```text
Sales Return
→ Finished Goods Stock IN
```

If it is only a financial adjustment:

```text
No stock movement
```

Document this distinction.

---

# 40. PAYMENT REVERSAL

Posted payments must not simply be deleted.

If a payment needs correction:

```text
Cancel / Reverse Payment
```

Create a compensating transaction or reversal.

Preserve the original payment record.

Create an audit event.

---

# 41. UNALLOCATED PAYMENTS

Support payments received without invoice allocation.

Example:

```text
Customer:
Retailer A

Payment:
₹5,000

Allocated:
₹0

Unallocated:
₹5,000
```

Show them in:

```text
Unallocated Payments
```

Allow later allocation.

---

# 42. DASHBOARD API

Use aggregated backend endpoints instead of downloading all transactions into the frontend.

Examples:

```text
GET /dashboard/owner
GET /dashboard/sales
GET /dashboard/inventory
GET /dashboard/production
GET /dashboard/receivables
GET /dashboard/audit
```

Return summarized data.

---

# 43. REPORT API

Create report endpoints such as:

```text
GET /reports/sales
GET /reports/sales/customer
GET /reports/sales/product

GET /reports/gst/outward

GET /reports/purchases

GET /reports/stock/summary
GET /reports/stock/ledger

GET /reports/production
GET /reports/production/variance
GET /reports/production/cost

GET /reports/payments
GET /reports/receivables
GET /reports/receivables/ageing

GET /reports/month-end
```

Support:

```text
date_from
date_to
customer_id
product_id
status
```

where appropriate.

---

# 44. REPORT EXPORTS

Every important report should support:

```text
CSV
Excel
PDF
```

The problem statement specifically requires monthly reports to be exportable to Excel/CSV and PDF.

Exports must contain:

```text
Company Name
Report Name
Date Range
Generated At
Generated By
Filters
Report Data
```

Do not export raw database IDs unless useful.

---

# 45. EXCEL EXPORT

Use proper spreadsheet formatting.

Include:

- column headers
- number formatting
- currency formatting
- date formatting
- totals
- summary section

Avoid dumping JSON into Excel.

---

# 46. PDF EXPORT

PDF reports should be professional and print-ready.

Include:

```text
O2A — Order to Audit

Sales Register
November 2026

Generated:
25 Nov 2026

--------------------------------
Report Data
--------------------------------
```

Add page numbers where practical.

---

# 47. AUDITOR READ-ONLY MODE

Accountant/auditor should be able to access:

```text
Sales
GST
Purchases
Stock
Production
Costing
Payments
Outstanding
Ageing
Audit Logs
```

They must not be able to:

```text
edit invoice
edit production
edit stock
delete payment
change BOM
modify ledger
```

unless explicitly authorized by the existing role model.

---

# 48. ROLE ACCESS MATRIX

Verify final RBAC.

### Salesman

Can:

```text
Create orders
View own orders
View own customer sales
```

Cannot:

```text
View all customers
Modify stock
Post production
Record payments
View sensitive audit reports
```

### Admin

Can:

```text
Approve orders
Create invoices
Dispatch
Record payments
View sales
View stock
```

### Production

Can:

```text
Manage production
View materials
Record production
View variance
View costing
```

### Accountant

Read-only:

```text
Sales
GST
Purchases
Stock
Payments
Outstanding
Reports
```

### Auditor

Read-only:

```text
All audit reports
Stock ledger
Production variance
GST
Sales
Purchases
Payments
Audit trail
```

### Owner

Can:

```text
View dashboard
View reports
View stock
View production
View sales
View outstanding
View audit status
```

---

# 49. MONTHLY REPORT PACKAGE

Create one-click:

```text
Generate Monthly Audit Package
```

Input:

```text
Month
Year
```

Generate:

```text
01_Sales_Register
02_GST_Outward_Supplies
03_Purchase_Register
04_Stock_Summary
05_Stock_Ledger
06_Production_Report
07_Production_Variance
08_Costing_Report
09_Payments_Collections
10_Receivables
11_Ageing
12_Audit_Summary
```

Export as:

```text
ZIP
```

containing:

```text
PDF
CSV / XLSX
```

where practical.

This should be a major final-demo feature.

---

# 50. AUDIT SUMMARY REPORT

Create a final summary:

```text
O2A Monthly Audit Summary

Period:
November 2026

Sales
----------------
Invoices: XX
Taxable Sales: ₹XX
GST: ₹XX
Gross Sales: ₹XX

Purchases
----------------
Purchase Value: ₹XX

Production
----------------
Runs: XX
Good Output: XXXX packets
Variance Alerts: XX

Inventory
----------------
Raw Materials: ₹XX
Packaging: ₹XX
Finished Goods: ₹XX

Collections
----------------
Collected: ₹XX

Receivables
----------------
Outstanding: ₹XX
Overdue: ₹XX

Audit Status
----------------
✓ Stock reconciled
✓ Sales reconciled
✓ GST reconciled
✓ Production reconciled
✓ Payments reconciled
```

---

# 51. BENCHMARK — FINAL END-TO-END TEST

The complete benchmark must now run through all four phases.

Use exactly the problem statement's benchmark data.

---

## Step 1 — Opening Stock

```text
Flour: 100 kg
Oil: 30 L
Spice: 5 kg
Pouches: 500
Cartons: 30
Finished Murukku 200g: 50 packets
```

---

## Step 2 — Purchase

```text
Flour:
60 kg

Rate:
₹45/kg
```

Post purchase.

Expected:

```text
Flour:
160 kg
```

---

## Step 3 — Production

BOM:

```text
Flour: 40 kg
Oil: 10 L
Spice: 1.2 kg
Pouches: 200
Cartons: 10

Expected:
200 packets
```

Actual:

```text
Flour: 40 kg
Oil: 10.5 L
Spice: 1.2 kg

Good Output:
188 packets

Damaged Pouches:
6

Cartons:
9
```

Expected:

```text
Flour:
120 kg

Oil:
19.5 L

Pouches:
306

Cartons:
21

Finished Goods:
238 packets
```

---

# 52. BENCHMARK — PRODUCTION VARIANCE

Expected:

```text
Yield:

188 vs 200
= -6%
```

Flag:

```text
FLAGGED
```

Oil:

```text
10 L planned
10.5 L actual
= +5%
```

Flag:

```text
FLAGGED
```

---

# 53. BENCHMARK — RETAILER A

Salesman A:

```text
Customer:
Retailer A

State:
Tamil Nadu

Quantity:
150 packets
```

Admin:

```text
Approve
Invoice
Dispatch
```

Invoice:

```text
Taxable:
₹7,500

CGST:
₹187.50

SGST:
₹187.50

Total:
₹7,875
```

Dispatch:

```text
238 - 150
= 88 packets
```

---

# 54. BENCHMARK — DISTRIBUTOR B

Salesman B:

```text
Customer:
Distributor B

State:
Karnataka

Quantity:
120 packets
```

Available:

```text
88 packets
```

Therefore:

```text
Shortage:
32 packets
```

The system must clearly show:

```text
Insufficient Finished Goods

Requested:
120

Available:
88

Shortage:
32
```

If an invoice is created for the eligible quantity/state, GST treatment must use IGST for the interstate supply.

Do not hardcode Karnataka-specific tax behavior outside the tax engine.

---

# 55. BENCHMARK — PAYMENT

Retailer A pays:

```text
₹4,000
```

Invoice:

```text
₹7,875
```

Outstanding:

```text
₹3,875
```

Invoice status:

```text
PARTIALLY_PAID
```

Customer outstanding:

```text
₹3,875
```

---

# 56. BENCHMARK — COSTING

Add:

```text
Labour:
₹1,200

Gas/Power:
₹600
```

The costing engine must calculate:

```text
Raw Material Cost
+
Packaging Cost
+
₹1,200 Labour
+
₹600 Gas/Power
=
Total Production Cost
```

Then:

```text
Cost per Packet
=
Total Production Cost / 188
```

The exact result must come from the selected inventory valuation method and actual consumption.

Do not hardcode a cost value.

---

# 57. BENCHMARK — FINAL REPORTS

Generate:

```text
Sales Register
GST Summary
Purchase Register
Stock Summary
Stock Ledger
Production Report
Production Variance
Costing Report
Payment Report
Receivables
Ageing
Audit Summary
```

The benchmark results must be visible in the reports.

---

# 58. FINAL BENCHMARK CHECKLIST

The application must demonstrate:

```text
✓ Flour closing = 120 kg

✓ Oil closing = 19.5 L

✓ Pouches closing = 306

✓ Cartons closing = 21

✓ Finished Goods after production = 238

✓ Finished Goods after Retailer A dispatch = 88

✓ Yield variance = -6%

✓ Oil variance = +5%

✓ Retailer A invoice = ₹7,875

✓ Retailer A payment = ₹4,000

✓ Retailer A outstanding = ₹3,875

✓ Distributor B shortage = 32 packets

✓ Interstate GST logic available

✓ Cost per packet calculated

✓ Monthly reports generated
```

---

# 59. FINAL DASHBOARD AFTER BENCHMARK

The owner dashboard should now be capable of showing something similar to:

```text
O2A Dashboard

Sales Today
₹7,875

Outstanding
₹3,875

Collections
₹4,000

Finished Goods
88 packets

Production
188 packets

Variance Alerts
2

Cost / Packet
₹XX.XX

Pending Orders
1
```

The actual numbers must come from the database.

---

# 60. AUDIT RECONCILIATION

Create reconciliation checks across modules.

### Sales vs Dispatch

Verify:

```text
Invoice quantity
vs
Dispatch quantity
```

### Dispatch vs Stock

Verify:

```text
Dispatch
=
Finished Goods Stock Out
```

### Production vs Stock

Verify:

```text
Production Output
=
Finished Goods Stock In
```

### Purchase vs Stock

Verify:

```text
Posted Purchase
=
Raw Material Stock Receipt
```

### Payments vs Receivables

Verify:

```text
Invoice Total
-
Credit Notes
-
Payments
=
Outstanding
```

### Production vs Cost

Verify:

```text
Production Cost
=
Material
+
Packaging
+
Labour
+
Overhead
```

---

# 61. RECONCILIATION SCREEN

Create:

```text
System Health / Reconciliation
```

Display:

```text
Sales ↔ Dispatch       ✓
Dispatch ↔ Stock       ✓
Purchase ↔ Stock       ✓
Production ↔ Stock     ✓
Invoice ↔ Payments     ✓
Production ↔ Costing   ✓
```

If mismatch:

```text
⚠ Mismatch detected
```

Allow navigation to the affected records.

---

# 62. DATA INTEGRITY CHECKS

Implement checks for:

```text
Duplicate invoice numbers
Duplicate production numbers
Duplicate payment numbers
Negative stock
Unbalanced payment allocation
Unbalanced credit note
Missing stock movement
Missing source reference
Invalid tax calculation
Invalid GST state
Invalid invoice total
```

These should be testable.

---

# 63. PERFORMANCE

Dashboard and reports must use backend aggregation.

Do not:

```text
download every invoice
download every stock movement
download every production record
```

and calculate everything in React.

Use SQL aggregation and indexed queries.

---

# 64. DATABASE INDEXING

Add indexes where appropriate:

```text
invoice_date
customer_id
invoice_status
payment_date
payment_customer_id
production_date
product_id
stock_item_id
stock_movement_date
reference_type
reference_id
audit_timestamp
audit_user_id
```

Avoid unnecessary indexes.

---

# 65. SECURITY

Every report must enforce authorization.

Do not rely on:

```text
frontend route hiding
```

for security.

Backend must enforce:

```text
role
permission
ownership
```

where applicable.

---

# 66. AUDIT LOGGING

Add audit actions:

```text
PAYMENT_CREATED
PAYMENT_POSTED
PAYMENT_ALLOCATED
PAYMENT_CANCELLED

CREDIT_NOTE_CREATED
CREDIT_NOTE_POSTED
CREDIT_NOTE_CANCELLED

REPORT_GENERATED

MONTH_END_RECONCILED

STOCK_RECONCILIATION_FAILED
```

Keep all existing Phase 1–3 audit actions.

---

# 67. REPORT SNAPSHOTS

Where useful, store report generation metadata:

```text
report_type
period
generated_by
generated_at
filters
```

Do not store huge duplicated report datasets unless needed.

---

# 68. FINAL UI NAVIGATION

Update the main application navigation to:

```text
Dashboard

Sales
├── Orders
├── Invoices
├── Dispatch
└── Customers

Production
├── Production Runs
├── BOMs
├── Variance
└── Costing

Inventory
├── Raw Materials
├── Packaging
├── Finished Goods
├── Stock Summary
└── Stock Ledger

Purchases
├── Purchases
└── Suppliers

Payments
├── Payments
├── Receivables
├── Ageing
└── Customer Statements

Reports
├── Sales
├── GST
├── Purchases
├── Stock
├── Production
├── Costing
└── Audit

Audit
├── Audit Trail
├── Reconciliation
└── Month-End

Settings
```

Only show menu items allowed for each role.

---

# 69. MOBILE SALESMAN EXPERIENCE

Do not make Phase 4 break the mobile salesman workflow.

The salesman must still be able to:

```text
Login
↓
Select Customer
↓
Select Product
↓
Enter Quantity
↓
Review
↓
Submit
↓
See Status
```

The problem statement expects a salesman to be able to place an order in under a minute.

Keep this workflow fast.

---

# 70. OFFLINE SUPPORT

If Phase 2 implemented offline order capture, verify that Phase 4 changes do not break it.

If offline support has not been implemented, do not destabilize the core system just to add it now.

It remains a stretch goal.

---

# 71. OPTIONAL STRETCH FEATURES

Only implement these after all required functionality passes:

```text
Offline order sync
Batch/expiry tracking
FEFO dispatch
Low-stock alerts
Production planning
Tally-compatible export
Mock e-Invoice / e-Way Bill format
Tamil interface
```

The problem statement lists these as stretch goals.

Do not sacrifice benchmark correctness for stretch features.

---

# 72. FINAL TEST SUITE

Run all tests from:

```text
Phase 1
Phase 2
Phase 3
Phase 4
```

Add tests for:

### Payments

```text
payment creation
payment posting
partial allocation
full allocation
multi-invoice allocation
over-allocation prevention
```

### Receivables

```text
invoice outstanding
partial payment
paid invoice
credit note
```

### Ageing

```text
current
1-30
31-60
61-90
90+
```

### GST

```text
intra-state
inter-state
tax calculation
rounding
invoice total
```

### Reports

```text
sales aggregation
GST aggregation
purchase aggregation
stock aggregation
production aggregation
payment aggregation
```

### Reconciliation

```text
stock
sales
payments
production
costing
```

---

# 73. END-TO-END INTEGRATION TEST

Create one complete automated benchmark test.

```text
1. Seed database
2. Create purchase
3. Post purchase
4. Create production
5. Post production
6. Create Retailer A order
7. Approve order
8. Generate invoice
9. Dispatch 150
10. Create Distributor B order
11. Verify shortage
12. Record Retailer A payment
13. Allocate ₹4,000
14. Calculate outstanding
15. Calculate ageing
16. Generate sales report
17. Generate GST report
18. Generate stock report
19. Generate production report
20. Generate costing report
21. Generate audit summary
22. Run reconciliation
```

Every stage must pass.

---

# 74. FINAL DOCUMENTATION

Update README with:

## System Architecture

Explain:

```text
Sales
Production
Inventory
Accounting
Reporting
Audit
```

## Data Model

Explain major entities.

## Stock Architecture

Explain:

```text
ledger-based stock
```

## Costing

Explain:

```text
valuation method
overhead allocation
```

## GST

Explain:

```text
intra-state vs inter-state
```

## Receivables

Explain:

```text
invoice
payment
allocation
outstanding
ageing
```

## Audit

Explain:

```text
immutable transaction history
audit logs
credit notes
reconciliation
```

---

# 75. FINAL DESIGN NOTE

Update the design note to include:

```text
1. Architecture
2. ER/Data Model
3. Sales Flow
4. Production Flow
5. Inventory Ledger
6. Costing
7. Payments & Receivables
8. GST
9. Audit Trail
10. Reconciliation
```

Keep the design note within the problem statement's maximum two-page requirement.

---

# 76. README BENCHMARK TABLE

Add:

```text
| Check | Expected | Actual | Status |
|-------|----------|--------|--------|
| Flour | 120 kg | ... | ✓ |
| Oil | 19.5 L | ... | ✓ |
| Pouches | 306 | ... | ✓ |
| Cartons | 21 | ... | ✓ |
| Finished Goods | 238 | ... | ✓ |
| FG after dispatch | 88 | ... | ✓ |
| Yield variance | -6% | ... | ✓ |
| Oil variance | +5% | ... | ✓ |
| Retailer A invoice | ₹7,875 | ... | ✓ |
| Retailer A outstanding | ₹3,875 | ... | ✓ |
| Distributor B shortage | 32 | ... | ✓ |
```

If anything differs:

```text
Explain why.
```

Do not hide differences.

---

# 77. FINAL DEMO FLOW

The final application must support this exact demo:

```text
LOGIN
 ↓
OWNER DASHBOARD
 ↓
Show today's overview
 ↓
SALES
 ↓
Salesman places Retailer A order
 ↓
ADMIN
 ↓
Approve
 ↓
Invoice
 ↓
Dispatch
 ↓
Show FG stock reduction
 ↓
PRODUCTION
 ↓
Show Murukku BOM
 ↓
Show production run
 ↓
Show actual vs planned
 ↓
Show -6% yield
 ↓
Show +5% oil variance
 ↓
Show costing
 ↓
PAYMENTS
 ↓
Record ₹4,000
 ↓
Allocate to invoice
 ↓
Show ₹3,875 outstanding
 ↓
DISTRIBUTOR B
 ↓
Place 120 packet order
 ↓
Show 32 packet shortage
 ↓
REPORTS
 ↓
Open Sales Register
 ↓
Open GST Report
 ↓
Open Stock Ledger
 ↓
Open Production Variance
 ↓
Open Costing
 ↓
Open Receivables
 ↓
Open Ageing
 ↓
AUDIT
 ↓
Open Reconciliation
 ↓
Show all checks passing
 ↓
Generate Monthly Audit Package
```

---

# 78. FINAL QUALITY BAR

Do not consider Phase 4 complete merely because the pages exist.

The application must behave as one connected system.

For example:

```text
Creating an invoice
must affect receivables.

Dispatching goods
must affect finished-goods stock.

Recording a payment
must reduce outstanding.

Posting production
must affect raw material and finished goods.

Posting a purchase
must affect raw material stock.

Generating reports
must use the same transactions.

Cancelling an invoice
must preserve the original transaction.

Every important change
must be auditable.
```

---

# 79. FINAL ACCEPTANCE CRITERIA

Phase 4 is complete only when:

### Payments

- [ ] Payments can be recorded
- [ ] Payments can be allocated
- [ ] Partial payment works
- [ ] Multiple invoice allocation works
- [ ] Unallocated payments supported
- [ ] Payment reversal supported

### Receivables

- [ ] Outstanding calculated correctly
- [ ] Invoice payment status correct
- [ ] Customer statement works
- [ ] Ageing works

### GST

- [ ] Sales GST report works
- [ ] CGST/SGST works
- [ ] IGST works
- [ ] Tax totals reconcile with invoices

### Reports

- [ ] Sales register
- [ ] Customer sales
- [ ] Product sales
- [ ] GST summary
- [ ] Purchase register
- [ ] Stock summary
- [ ] Stock ledger
- [ ] Production report
- [ ] Variance report
- [ ] Costing report
- [ ] Payment report
- [ ] Outstanding report
- [ ] Ageing report
- [ ] Audit summary

### Audit

- [ ] Audit trail viewer
- [ ] Credit-note workflow
- [ ] Payment reversal
- [ ] Reconciliation
- [ ] Month-end checks

### Dashboard

- [ ] Owner dashboard
- [ ] Sales KPIs
- [ ] Inventory KPIs
- [ ] Production KPIs
- [ ] Variance alerts
- [ ] Receivables KPIs
- [ ] Costing KPIs

### Export

- [ ] CSV
- [ ] Excel
- [ ] PDF
- [ ] Monthly audit package

### Benchmark

- [ ] Full benchmark passes
- [ ] Numbers reconcile
- [ ] Reports contain benchmark
- [ ] Audit reconciliation passes

### Regression

- [ ] Phase 1 tests pass
- [ ] Phase 2 tests pass
- [ ] Phase 3 tests pass
- [ ] Phase 4 tests pass

---

# 80. DEPLOYMENT READINESS

Ensure:

```text
docker compose up
```

or the project's established single run command starts the complete system.

Verify:

```text
Database migrations
Seed data
Backend
Frontend
PDF generation
Excel/CSV export
Authentication
RBAC
```

Document all commands.

---

# 81. FINAL SUBMISSION READINESS

The repository must contain:

```text
Source Code
README
Design Note
Database Migrations
Seed Script
Automated Tests
Docker Configuration
Environment Example
Demo Credentials
```

Do not commit:

```text
.env
real passwords
real customer data
production secrets
API keys
```

Use dummy data only, as required by the problem statement.

---

# 82. FINAL OUTPUT FROM THE CODING AGENT

After implementation, report:

```text
1. Phase 4 implementation summary
2. Files created
3. Files modified
4. Database migrations
5. API endpoints
6. Frontend pages
7. Services
8. Payment architecture
9. Receivable architecture
10. GST reporting architecture
11. Audit architecture
12. Dashboard architecture
13. Reconciliation checks
14. Tests
15. Benchmark results
16. Export functionality
17. Deployment commands
18. Known limitations
19. Remaining optional stretch goals
```

Do not claim that something works unless it has actually been tested.

---

# 83. FINAL INSTRUCTION

**Build Phase 4 as the final production-quality integration layer of O2A.**

Do not rewrite Phase 1, Phase 2 or Phase 3.

Do not duplicate existing business logic.

Do not hardcode dashboard values.

Do not hardcode report values.

Do not create fake stock balances.

Do not delete posted financial transactions.

Use the existing ledger, invoice, production, BOM and audit architecture.

The final system must demonstrate:

```text
ORDER
  ↓
APPROVAL
  ↓
GST INVOICE
  ↓
DISPATCH
  ↓
FINISHED GOODS STOCK
  ↓
PAYMENT
  ↓
RECEIVABLE
  ↓
AGEING
  ↓
MONTHLY REPORT
  ↓
AUDIT
```

while simultaneously supporting:

```text
PURCHASE
  ↓
RAW MATERIAL STOCK
  ↓
BOM
  ↓
PRODUCTION
  ↓
VARIANCE
  ↓
COSTING
  ↓
FINISHED GOODS
```

Both flows must meet in the same ledger-based inventory system.

**Prioritize correctness, traceability, reconciliation, auditability and benchmark accuracy over adding unnecessary features.**