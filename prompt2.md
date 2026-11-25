# O2A — Order to Audit
## Phase 2: Sales → Order → Approval → GST Invoice → Dispatch

You are continuing development of **O2A (Order to Audit)**, an integrated business management system for a small packaged-food manufacturer.

Phase 1 has already been completed.

This is **Phase 2 of 4**.

The objective of Phase 2 is to implement the complete **Sales Loop**:

```text
Salesman
   ↓
Customer Selection
   ↓
Product Selection
   ↓
Sales Order
   ↓
Admin Verification
   ↓
Finished-Goods Stock Check
   ↓
Approval
   ↓
GST Invoice
   ↓
Dispatch
   ↓
Finished-Goods Stock Reduction
```

This phase must be built on top of the existing Phase 1 architecture.

DO NOT rewrite Phase 1.

DO NOT replace the database architecture.

DO NOT create a separate sales system.

Extend the existing O2A application cleanly.

---

# 1. BUSINESS OBJECTIVE

The current business problem is that salesmen currently send orders through phone calls or WhatsApp and the admin manually re-enters them.

O2A must eliminate that duplication.

The salesman should enter the order directly into the application.

The admin should receive the order, verify it, check stock, approve/reject it, generate the GST invoice, and record dispatch.

The system must maintain traceability from:

```text
Sales Order
    ↓
Approval
    ↓
Invoice
    ↓
Dispatch
    ↓
Stock Movement
```

Every stage must be connected to the previous stage.

Do not allow users to create disconnected invoices or dispatches without source documents.

---

# 2. IMPORTANT BUSINESS RULE

The most important rule of Phase 2:

## Stock must never be silently overwritten.

When dispatch happens:

```text
Finished Goods Stock
        ↓
Stock Movement
        ↓
DISPATCH
        ↓
Source = Invoice / Dispatch
```

The stock quantity must be derived from or reconciled against stock movements.

Do not implement:

```text
product.stock_quantity -= quantity
```

as the only mechanism.

The problem statement explicitly requires a ledger-based and traceable stock architecture.

Phase 3 will expand this into the full inventory and production ledger, so Phase 2 must integrate with that architecture rather than creating a temporary stock system.

---

# 3. USERS INVOLVED

Phase 2 primarily uses:

## SALESMAN

Can:

- Login
- View permitted customers
- Browse products
- View current selling prices
- Create order
- Add multiple products
- Submit order
- View own orders
- View order status
- View order details
- View customer-wise sales history

## ADMIN

Can:

- View incoming orders
- Search/filter orders
- Open order details
- Verify customer
- Verify products
- Edit quantity where allowed
- Edit price where authorized
- Check stock
- Approve
- Reject
- Generate GST invoice
- Download invoice PDF
- Share invoice
- Record dispatch
- View dispatch history

## OWNER

For now:

- Read-only sales overview

Do not implement advanced analytics yet.

---

# 4. ORDER STATUS MODEL

Create a controlled order lifecycle.

Use:

```text
DRAFT
SUBMITTED
UNDER_REVIEW
APPROVED
REJECTED
INVOICED
PARTIALLY_DISPATCHED
DISPATCHED
CANCELLED
```

The normal flow is:

```text
DRAFT
 ↓
SUBMITTED
 ↓
UNDER_REVIEW
 ↓
APPROVED
 ↓
INVOICED
 ↓
DISPATCHED
```

Do not allow arbitrary status changes from the UI.

Status transitions must be controlled by backend business logic.

For example:

A salesman cannot change:

```text
APPROVED → DISPATCHED
```

The admin must perform the appropriate operation.

---

# 5. DATABASE EXTENSIONS

Add the following entities to the Phase 1 database.

## sales_orders

```text
id
order_number
customer_id
salesman_id
order_date
status
notes
subtotal
discount_total
taxable_value
cgst_amount
sgst_amount
igst_amount
grand_total
created_at
updated_at
submitted_at
approved_at
approved_by
rejected_at
rejected_by
rejection_reason
```

Use proper foreign keys.

Do not store calculated totals without ensuring they are generated consistently by backend logic.

---

# 6. SALES ORDER ITEMS

Create:

```text
sales_order_items
-----------------
id
sales_order_id
product_id
quantity
unit_price
discount
taxable_value
gst_rate
cgst_amount
sgst_amount
igst_amount
line_total
created_at
updated_at
```

Important:

The order item must retain the price used when the order was created/approved.

Do not rely on the current product price after the order has been submitted.

For example:

```text
Today:
Murukku = ₹50

Order created:
₹50

Tomorrow:
Murukku = ₹55
```

The existing order should still retain its original agreed price unless an authorized admin explicitly changes it.

---

# 7. ORDER NUMBER

Generate unique order numbers.

Example:

```text
SO-2026-000001
SO-2026-000002
```

Do not allow duplicate order numbers.

Order numbers must be generated server-side.

Do not trust frontend-generated numbers.

---

# 8. SALESMAN MOBILE UI

Create a mobile-first order-entry interface.

The salesman should be able to create an order in under one minute.

The problem statement explicitly says usability includes the salesman being able to place an order in under a minute.

Design the flow as:

```text
Create Order
     ↓
Select Customer
     ↓
Add Products
     ↓
Review
     ↓
Submit
```

---

# 9. CUSTOMER SELECTION

Screen:

```text
Select Customer

[Search customers...]

Retailer A
Tamil Nadu
GSTIN: XXXXX

Distributor B
Karnataka
GSTIN: XXXXX
```

Show:

- customer name
- customer type
- location
- GST status where available

Do not allow inactive customers to receive new orders.

---

# 10. PRODUCT SELECTION

After selecting the customer:

```text
Add Products

Search product...

Murukku 200 g
₹50 / packet

[-] 150 [+]
```

The interface must be optimized for mobile.

Use large touch targets.

Avoid forcing the salesman to open complicated forms.

---

# 11. PRICE LOGIC

Price must come from the active product price.

If customer-specific pricing is implemented in Phase 1, use that pricing.

Otherwise use the standard active price.

The salesman should not freely modify the price.

Admin may modify the price during verification if authorized.

Every price modification must be recorded in the audit trail.

---

# 12. ORDER REVIEW

Before submission show:

```text
Order Review

Customer:
Retailer A

Products:

Murukku 200 g
150 × ₹50
₹7,500

Tax:
CGST 2.5%    ₹187.50
SGST 2.5%    ₹187.50

Total:
₹7,875

[Submit Order]
```

Do not finalize tax until the backend validates the customer's place of supply and applicable GST rules.

---

# 13. PLACE OF SUPPLY / GST LOGIC

The benchmark specifies:

Factory:

```text
Tamil Nadu
```

Retailer A:

```text
Tamil Nadu
```

Therefore:

```text
CGST + SGST
```

Distributor B:

```text
Karnataka
```

Therefore:

```text
IGST
```

The problem statement explicitly expects CGST + SGST for Retailer A and IGST for Distributor B.

Implement this as business logic.

Do NOT simply hardcode:

```text
Tamil Nadu = CGST/SGST
Karnataka = IGST
```

Instead:

```text
company_state
customer_state
        ↓
tax determination service
        ↓
intra-state / inter-state
        ↓
tax components
```

This allows the application to support other states later.

---

# 14. GST CONFIGURATION

Create a configurable company/business configuration:

```text
company_name
company_address
company_state
company_state_code
company_gstin
invoice_prefix
financial_year
```

For the benchmark:

```text
State:
Tamil Nadu

GST:
5%
```

The exact company identity can use dummy data.

Do not use real company information.

---

# 15. GST CALCULATION

For taxable value:

```text
Taxable Value = Quantity × Unit Price − Discount
```

For intra-state:

```text
GST = 5%

CGST = 2.5%
SGST = 2.5%
```

For inter-state:

```text
IGST = 5%
```

For the benchmark:

```text
150 × ₹50
= ₹7,500

CGST = ₹187.50
SGST = ₹187.50

Total = ₹7,875
```

Use decimal-safe monetary calculations.

Do not use floating-point calculations for money.

Use:

- integer paise
OR
- proper Decimal arithmetic

throughout the backend.

---

# 16. ADMIN ORDER QUEUE

Create:

```text
Orders
```

with tabs/filters:

```text
All
Pending Review
Approved
Rejected
Invoiced
Dispatched
```

Table:

```text
Order       Customer       Salesman     Amount     Status
---------------------------------------------------------
SO-0001     Retailer A     Salesman A   ₹7,875     Pending
SO-0002     Distributor B  Salesman B   ₹6,300     Pending
```

Use badges for status.

---

# 17. ORDER VERIFICATION SCREEN

When admin opens an order:

```text
Order #SO-2026-000001

Customer
Retailer A
Tamil Nadu

Products
Murukku 200 g
150 packets
₹50

Stock Check
Available: 238
Required: 150
Status: AVAILABLE ✓
```

Actions:

```text
[Approve Order]
[Reject Order]
[Edit Order]
```

If editing:

Record:

```text
original value
new value
user
timestamp
reason
```

in the audit log.

---

# 18. STOCK AVAILABILITY CHECK

Before approval, the backend must calculate available finished goods.

Example:

```text
Available:
238

Requested:
150

Result:
SUFFICIENT
```

Display:

```text
✓ Stock available
```

If insufficient:

```text
Available:
88

Requested:
120

Shortage:
32
```

Display:

```text
⚠ Insufficient stock

Shortage: 32 packets
```

The benchmark specifically requires Distributor B's 32-packet shortage to be flagged.

---

# 19. DO NOT AUTOMATICALLY CREATE STOCK

An order does not increase or decrease stock.

Approval does not decrease finished goods.

Invoice creation does not decrease finished goods.

Only dispatch should create the finished-goods stock-out movement.

This distinction is extremely important.

Correct:

```text
Order
  ↓
Reservation/check
  ↓
Approval
  ↓
Invoice
  ↓
Dispatch
  ↓
Stock reduction
```

Do not reduce stock merely because an order was placed.

---

# 20. STOCK RESERVATION

Implement a simple reservation mechanism if practical.

When multiple approved orders compete for the same stock, the system should prevent over-commitment.

For example:

```text
Stock = 100

Order A = 60
Order B = 60
```

The system must not blindly approve both.

At minimum:

```text
Available stock
minus
already reserved quantity
```

should be considered when validating new orders.

If full reservation is not implemented in Phase 2, clearly document the limitation.

However, the benchmark flow must work correctly.

---

# 21. APPROVAL

When admin approves:

```text
SUBMITTED
    ↓
UNDER_REVIEW
    ↓
APPROVED
```

Store:

```text
approved_by
approved_at
```

Do not allow an already rejected order to be approved without an explicit controlled workflow.

---

# 22. REJECTION

Admin should be able to reject an order.

Require:

```text
Rejection reason
```

Example:

```text
Reason:
Insufficient stock
```

or:

```text
Customer requested unavailable pricing
```

Store the reason permanently.

Do not simply delete the order.

---

# 23. GST INVOICE GENERATION

Approved order can be converted into a GST invoice.

Invoice lifecycle:

```text
APPROVED
   ↓
CREATE INVOICE
   ↓
INVOICED
```

Create:

```text
invoices
--------
id
invoice_number
sales_order_id
customer_id
invoice_date
financial_year
place_of_supply
taxable_value
cgst_amount
sgst_amount
igst_amount
total_tax
grand_total
status
created_by
created_at
```

Invoice items:

```text
invoice_items
-------------
id
invoice_id
product_id
description
hsn_code
quantity
unit
unit_price
taxable_value
gst_rate
cgst_amount
sgst_amount
igst_amount
line_total
```

---

# 24. INVOICE NUMBERING

Implement financial-year-aware invoice numbering.

Example:

```text
INV/2026-27/000001
INV/2026-27/000002
```

The numbering must be sequential and unique.

Do not allow two invoices to receive the same number.

Do not generate invoice numbers on the frontend.

---

# 25. POSTED INVOICES

Once an invoice is posted:

Do NOT allow arbitrary deletion.

The problem statement specifically says posted invoices should be cancelled through a credit-note mechanism rather than deleted.

For Phase 2:

Implement:

```text
POSTED
CANCELLED
```

If full credit-note functionality is not yet implemented, provide the cancellation foundation and clearly mark full credit-note handling for a later phase.

Never delete posted invoices from the database.

---

# 26. INVOICE PDF

Generate a professional GST invoice PDF.

Include:

```text
O2A
Order to Audit

Seller:
Company name
Address
GSTIN

Invoice Number
Invoice Date

Bill To:
Customer name
Address
GSTIN

Place of Supply

------------------------------------------------
Product | HSN | Qty | Rate | Taxable | GST
------------------------------------------------

Subtotal
CGST
SGST / IGST
Grand Total
------------------------------------------------
```

Include:

- invoice number
- invoice date
- customer details
- seller details
- GSTIN
- HSN
- quantity
- unit price
- taxable value
- GST rate
- CGST/SGST or IGST
- total
- place of supply

Make the PDF suitable for sharing with a customer.

---

# 27. INVOICE DOWNLOAD

Admin should have:

```text
[Download PDF]
```

The PDF must be generated from backend data.

Do not generate a fake screenshot-style invoice.

---

# 28. CUSTOMER SHARING

Provide a simple sharing option.

Possible implementation:

```text
Share Invoice
```

Generate a secure invoice link or download/share mechanism.

A WhatsApp share URL or email sharing mechanism is sufficient for this phase.

Do not expose sensitive invoice data through predictable public URLs.

---

# 29. DISPATCH

After invoice generation:

```text
Invoice
   ↓
Dispatch
```

Create:

```text
dispatches
----------
id
dispatch_number
invoice_id
dispatch_date
status
created_by
created_at
```

Create:

```text
dispatch_items
--------------
id
dispatch_id
product_id
quantity
```

Support full dispatch.

Prepare the schema for partial dispatch.

---

# 30. DISPATCH VALIDATION

Before dispatch:

Check:

```text
Invoice exists
Invoice is posted
Customer valid
Product valid
Quantity > 0
Available finished goods >= dispatch quantity
```

If stock is insufficient:

```text
DISPATCH BLOCKED

Available:
88

Requested:
120

Shortage:
32
```

Do not allow negative finished-goods stock.

---

# 31. DISPATCH STOCK MOVEMENT

When dispatch is successfully posted, create a stock movement:

```text
type:
DISPATCH

quantity:
-150

item:
Murukku 200 g

source_type:
DISPATCH

source_id:
DISPATCH-ID
```

The operation must be transactional.

If stock movement fails:

```text
dispatch must not be marked successful
```

and vice versa.

This prevents inconsistent data.

---

# 32. TRANSACTION SAFETY

The following operations must be atomic:

## Invoice posting

```text
Create invoice
+
Create invoice items
+
Update order status
```

## Dispatch

```text
Validate stock
+
Create dispatch
+
Create stock movement
+
Update invoice/order status
```

If any operation fails:

```text
ROLLBACK
```

Do not leave half-completed transactions.

---

# 33. BENCHMARK SCENARIO

Phase 2 MUST support this exact benchmark sequence.

Initial finished goods:

```text
Murukku 200 g:
50 packets
```

After Phase 3 production this will become:

```text
238 packets
```

Phase 2 must be capable of receiving this stock state.

Then:

## Retailer A

Salesman A creates:

```text
Customer:
Retailer A

Product:
Murukku 200 g

Quantity:
150
```

Admin verifies:

```text
Available:
238

Requested:
150

Status:
Available
```

Approve.

Generate invoice:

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
238 - 150 = 88 packets
```

This exact result is required by the benchmark.

---

# 34. DISTRIBUTOR B

Salesman B creates:

```text
Customer:
Distributor B

Product:
Murukku 200 g

Quantity:
120
```

Available:

```text
88
```

Therefore:

```text
Shortage:
32 packets
```

The admin interface must clearly show:

```text
⚠ INSUFFICIENT STOCK

Requested: 120
Available: 88
Shortage: 32
```

Do not silently reduce the order.

Do not allow negative stock.

Do not pretend the order can be completely dispatched.

If partial dispatch is supported, clearly distinguish:

```text
Ordered: 120
Available: 88
Dispatchable: 88
Backorder: 32
```

If partial dispatch is not implemented, block the dispatch and show the shortage.

---

# 35. ORDER HISTORY

Salesman should have:

```text
My Orders
```

with:

```text
Order
Customer
Date
Amount
Status
```

Clicking an order should show:

```text
Order details
Status timeline
Products
Price
Tax
Total
Invoice
Dispatch status
```

Salesman should only see orders they are authorized to see.

---

# 36. CUSTOMER-WISE SALES

Create a basic customer sales view.

Example:

```text
Retailer A

Orders:
12

Sales:
₹54,500

Last Order:
25 Nov 2026
```

Only calculate metrics from actual database records.

Do not create placeholder numbers.

---

# 37. ADMIN SALES VIEW

Create:

```text
Sales Orders
Invoices
Dispatches
```

with:

- search
- filters
- date range
- customer filter
- salesman filter
- status filter

Use server-side filtering where appropriate.

---

# 38. AUDIT TRAIL

Every important sales action must create an audit entry.

Examples:

```text
ORDER_CREATED
ORDER_SUBMITTED
ORDER_EDITED
ORDER_APPROVED
ORDER_REJECTED
INVOICE_CREATED
INVOICE_POSTED
INVOICE_CANCELLED
DISPATCH_CREATED
DISPATCH_POSTED
```

Record:

```text
user
timestamp
entity
action
old values
new values
```

The audit log must be append-only from the normal application UI.

---

# 39. ROLE SECURITY

Ensure:

### Salesman cannot:

- approve orders
- generate invoices
- dispatch orders
- modify GST configuration
- modify product prices globally
- view other salesmen's private orders unless explicitly permitted

### Admin can:

- verify orders
- approve/reject
- generate invoices
- dispatch

### Production cannot:

- approve sales orders
- generate invoices
- dispatch

Enforce these permissions in the backend.

Frontend hiding alone is NOT security.

---

# 40. API ENDPOINTS

Implement clean APIs such as:

```text
POST   /api/orders
GET    /api/orders
GET    /api/orders/{id}
PUT    /api/orders/{id}
POST   /api/orders/{id}/submit
POST   /api/orders/{id}/approve
POST   /api/orders/{id}/reject

GET    /api/orders/{id}/stock-check

POST   /api/invoices
GET    /api/invoices
GET    /api/invoices/{id}
GET    /api/invoices/{id}/pdf
POST   /api/invoices/{id}/cancel

POST   /api/dispatches
GET    /api/dispatches
GET    /api/dispatches/{id}
POST   /api/dispatches/{id}/post
```

Do not allow frontend users to directly manipulate database state.

---

# 41. BACKEND SERVICE LAYER

Keep business logic in dedicated services.

For example:

```text
OrderService
TaxService
InvoiceService
DispatchService
StockService
AuditService
```

Tax calculation should not be duplicated in:

```text
React component
Invoice endpoint
PDF generator
```

Instead:

```text
TaxService
    ↓
Tax result
    ↓
Order / Invoice / PDF
```

---

# 42. MONEY HANDLING

Continue the Phase 1 rule:

Never use floating-point arithmetic for money.

Use:

```text
Decimal
```

or:

```text
integer paise
```

Example:

```text
₹7,500
₹187.50
₹7,875
```

must calculate exactly.

Add automated tests for:

```text
₹50 × 150 = ₹7,500
5% GST = ₹375
CGST = ₹187.50
SGST = ₹187.50
Total = ₹7,875
```

---

# 43. TESTING

Add backend tests for:

## Orders

```text
create order
submit order
reject order
approve order
invalid customer
inactive customer
invalid quantity
```

## Stock

```text
sufficient stock
insufficient stock
zero stock
multiple orders competing for stock
```

## GST

```text
intra-state → CGST + SGST
inter-state → IGST
5% GST
correct rounding
```

## Invoice

```text
invoice number uniqueness
invoice totals
invoice item totals
invoice cannot be deleted
```

## Dispatch

```text
valid dispatch
insufficient stock
negative stock prevention
duplicate dispatch prevention
```

## Authorization

```text
salesman cannot approve
production cannot invoice
admin can approve
admin can invoice
```

---

# 44. FRONTEND UX

Use consistent states:

```text
Loading
Empty
Success
Error
Unauthorized
Forbidden
```

Use confirmation dialogs for:

```text
Approve
Reject
Post Invoice
Cancel Invoice
Dispatch
```

For irreversible operations, clearly explain the consequence.

Example:

```text
Post Invoice?

Once posted, the invoice cannot be deleted.
Cancellation will require the appropriate cancellation workflow.

[Cancel] [Post Invoice]
```

---

# 45. MOBILE SALESMAN EXPERIENCE

Optimize for:

```text
One-hand usage
Large buttons
Minimal typing
Fast customer search
Fast product search
Quantity controls
Clear totals
Clear submission button
```

The salesman should not need to understand GST calculations.

Show the final total clearly.

Keep advanced tax details collapsible if necessary.

---

# 46. ADMIN DESKTOP EXPERIENCE

Admin should have a dense but readable workflow.

Example:

```text
Pending Orders

┌─────────────────────────────────────────────┐
│ SO-0001   Retailer A     150 × Murukku      │
│ ₹7,875    Stock: Available                 │
│                                             │
│ [Review]                                    │
└─────────────────────────────────────────────┘
```

The admin should be able to go from:

```text
Order
→ Review
→ Approve
→ Invoice
→ Dispatch
```

without unnecessary navigation.

---

# 47. INVOICE PREVIEW

Before posting:

```text
Invoice Preview
```

Display exactly what will be generated.

Allow:

```text
[Back]
[Post Invoice]
```

After posting:

```text
Invoice Posted ✓

[Download PDF]
[Share]
[Create Dispatch]
```

---

# 48. NO FAKE DATA IN PRODUCTION UI

Seed data is allowed.

Hardcoded dashboard numbers are NOT allowed.

All order totals, tax amounts, stock values and invoice data must originate from the database/business logic.

---

# 49. PHASE 2 DOES NOT COMPLETE PAYMENT SYSTEM

Do not build the complete payment/outstanding/ageing module yet.

Phase 4 will handle:

```text
Invoice
→ Payment
→ Outstanding
→ Ageing
→ Collection Reports
```

However, keep the invoice schema ready for payments to reference it.

---

# 50. PHASE 2 COMPLETION CHECKLIST

## Salesman

- [ ] Login
- [ ] Customer selection
- [ ] Product selection
- [ ] Quantity
- [ ] Price display
- [ ] Order review
- [ ] Submit
- [ ] Order history
- [ ] Status tracking

## Admin

- [ ] Order queue
- [ ] Search
- [ ] Filters
- [ ] Order review
- [ ] Stock check
- [ ] Edit order
- [ ] Approve
- [ ] Reject
- [ ] Rejection reason

## GST

- [ ] Company state configuration
- [ ] Customer state
- [ ] Intra-state calculation
- [ ] Inter-state calculation
- [ ] CGST
- [ ] SGST
- [ ] IGST
- [ ] HSN
- [ ] GST rate
- [ ] Exact money calculation

## Invoice

- [ ] Invoice creation
- [ ] Financial-year numbering
- [ ] Invoice items
- [ ] Invoice PDF
- [ ] Download
- [ ] Share
- [ ] Posted status
- [ ] Cancellation foundation

## Dispatch

- [ ] Dispatch creation
- [ ] Stock validation
- [ ] Stock movement
- [ ] Negative-stock prevention
- [ ] Dispatch history

## Audit

- [ ] Order audit
- [ ] Approval audit
- [ ] Invoice audit
- [ ] Dispatch audit

## Security

- [ ] Backend authorization
- [ ] Role restrictions
- [ ] Protected APIs
- [ ] Validation

## Testing

- [ ] Order tests
- [ ] GST tests
- [ ] Stock tests
- [ ] Invoice tests
- [ ] Dispatch tests
- [ ] Authorization tests

---

# 51. BENCHMARK ACCEPTANCE TEST

Before declaring Phase 2 complete, run this exact scenario:

### Initial state

```text
Murukku 200 g:
238 packets
```

### Step 1

Salesman A:

```text
Retailer A
150 packets
```

### Step 2

Admin:

```text
Approve
```

### Step 3

Invoice:

```text
Taxable value = ₹7,500
CGST = ₹187.50
SGST = ₹187.50
Total = ₹7,875
```

### Step 4

Dispatch:

```text
150 packets
```

### Expected stock:

```text
238 - 150 = 88 packets
```

### Step 5

Salesman B:

```text
Distributor B
120 packets
```

### Expected result:

```text
Available = 88
Requested = 120
Shortage = 32
```

The system must flag the shortage.

These values must match the internship benchmark.

---

# 52. FINAL QUALITY REQUIREMENT

Before finishing Phase 2:

1. Run database migrations.
2. Run seed data.
3. Start backend.
4. Start frontend.
5. Test every role.
6. Run automated tests.
7. Execute the benchmark scenario.
8. Verify all benchmark numbers.
9. Download the generated invoice PDF.
10. Verify GST values.
11. Verify stock movement.
12. Verify audit logs.
13. Test insufficient-stock behavior.
14. Test unauthorized actions.
15. Fix all critical errors.
16. Remove console errors.
17. Update README.
18. Update API documentation.
19. Create a clean git commit.

Do not start Phase 3 until the Phase 2 sales loop is stable.

Phase 3 will build on this foundation and implement:

```text
Purchase
→ Raw Material Inventory
→ BOM
→ Production Run
→ Actual Consumption
→ Yield
→ Wastage
→ Variance
→ Finished Goods
→ Cost per Packet
```

The Phase 2 architecture must therefore be ready to connect dispatch stock movements with the production/inventory ledger implemented in Phase 3.