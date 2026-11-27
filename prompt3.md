# O2A — Order to Audit
## Phase 3 Development Prompt
### Production + Raw Material Inventory + BOM + Variance + Costing

You are continuing development of **O2A — Order to Audit**, the Order-to-Audit system for a small packaged South Indian snacks manufacturer.

Phase 1 and Phase 2 are already implemented.

**DO NOT rewrite or replace the existing architecture.**

Extend the existing codebase cleanly and preserve all working Phase 1 and Phase 2 functionality.

---

# 1. PHASE 3 OBJECTIVE

Build the complete **Production Loop**:

**Purchase → Raw Material Stock → BOM → Production Run → Material Issue → Actual Output → Wastage → Finished Goods Stock → Planned vs Actual Variance → Production Cost → Cost per Packet**

The production module is the most important part of this project.

The problem statement specifically requires:

- BOM for every finished product
- standard quantity of raw materials and packaging per batch
- expected production yield
- production run recording
- actual raw-material consumption
- actual output
- wastage/scrap
- automatic raw-material stock reduction
- automatic finished-goods stock increase
- planned-vs-actual consumption comparison
- planned-vs-actual yield comparison
- variance tolerance and alerts
- correct unit conversion
- production costing
- cost per packet

The system must remain **ledger-based** and traceable.

---

# 2. IMPORTANT IMPLEMENTATION RULE

Do not create a fake production module that simply changes stock numbers.

Every stock change must create a proper inventory movement.

The system must be able to answer:

> Why did this item's stock change?

For example:

```text
Flour
↓
Production Run PR-2026-000001
↓
40 kg issued
↓
Stock Ledger Movement
↓
Production Run reference
↓
User + timestamp
```

Likewise:

```text
Murukku 200g
↑
188 packets produced
↑
Production Run PR-2026-000001
↑
Finished Goods Stock Ledger
```

---

# 3. DO NOT BREAK EXISTING PHASES

Before making changes:

1. Inspect the existing repository.
2. Understand the existing database schema.
3. Understand existing authentication and RBAC.
4. Understand existing inventory/stock implementation from Phase 1/2.
5. Understand existing product, raw material and BOM structures.
6. Understand existing order/invoice/dispatch implementation.
7. Reuse existing services and components wherever possible.
8. Create migrations for schema changes.
9. Do not duplicate existing models.
10. Do not create parallel stock systems.

If Phase 1 or Phase 2 already contains partial BOM or inventory structures, **extend them instead of creating duplicates**.

---

# 4. PHASE 3 MODULES

Implement these modules:

### A. Purchase / Raw Material Receipt
### B. Raw Material Inventory
### C. BOM Management
### D. Production Run Management
### E. Material Issue
### F. Actual Output & Wastage
### G. Planned vs Actual Variance
### H. Finished Goods Stock
### I. Production Costing
### J. Cost Per Packet
### K. Production Reports
### L. Inventory Ledger
### M. Audit Trail
### N. Benchmark Scenario Validation

---

# 5. DATABASE DESIGN

Use the existing database conventions.

Create or extend the following entities.

---

## 5.1 Purchase

If Phase 1/2 does not already contain purchases, create:

```text
purchases
---------
id
purchase_number
supplier_id
purchase_date
status
subtotal
tax_amount
total_amount
notes
created_by
created_at
updated_at
```

Purchase items:

```text
purchase_items
--------------
id
purchase_id
raw_material_id
quantity
unit
unit_price
taxable_amount
tax_amount
total_amount
batch_number
expiry_date
```

Purchase statuses:

```text
DRAFT
POSTED
CANCELLED
```

Only a **POSTED** purchase should affect stock.

When a purchase is posted:

```text
Purchase
    ↓
Stock Receipt
    ↓
Raw Material Inventory Ledger
    ↓
Stock Balance
```

---

# 6. RAW MATERIAL INVENTORY

Raw materials and packaging materials must have independent stock tracking.

Examples:

```text
Flour
Cooking Oil
Salt and Spice Mix
200g Pouch
Carton
```

Every stock movement must contain at least:

```text
item
item_type
quantity
unit
movement_type
reference_type
reference_id
date
user
notes
```

Movement types should include:

```text
OPENING_BALANCE
PURCHASE_RECEIPT
PRODUCTION_ISSUE
PRODUCTION_RETURN
PRODUCTION_WASTAGE
ADJUSTMENT_IN
ADJUSTMENT_OUT
```

For finished goods:

```text
PRODUCTION_OUTPUT
SALES_DISPATCH
RETURN_IN
ADJUSTMENT_IN
ADJUSTMENT_OUT
```

---

# 7. STOCK LEDGER ARCHITECTURE

Do NOT maintain stock as a manually editable number.

The authoritative source should be the inventory ledger.

Conceptually:

```text
Opening Balance
+ Purchases
+ Production Output
+ Returns
+ Adjustments In
- Production Issues
- Sales Dispatch
- Wastage
- Adjustments Out
= Closing Balance
```

The UI can display a cached/current balance if needed for performance, but it must be reconcilable against the ledger.

Implement a stock calculation/service such as:

```text
StockService.getCurrentStock(itemId)
StockService.getLedger(itemId)
StockService.getStockAtDate(itemId, date)
StockService.reconcile(itemId)
```

---

# 8. UNIT CONVERSION ENGINE

This is critical.

The system must correctly handle:

```text
kg
g
litre
ml
piece
packet
carton
```

Do not compare incompatible units directly.

Implement a central unit conversion service.

Examples:

```text
1 kg = 1000 g
1 litre = 1000 ml
1 carton = 20 packets
```

For example:

```text
40 kg = 40,000 g
10.5 litre = 10.5 litre
200 pieces = 200 pieces
10 cartons = 200 packets
```

The system must preserve precision.

Use:

- Decimal on backend
- Decimal-compatible database types
- integer minor units for money where appropriate

**Never use floating-point arithmetic for money.**

---

# 9. BOM MANAGEMENT

Build a complete BOM management interface.

Each finished product can have one or more BOM versions.

Example:

```text
Product:
Murukku 200g

BOM:
Version 1
Batch Size:
1 batch

Expected Output:
200 packets
```

BOM items:

```text
Flour             40 kg
Cooking Oil       10 L
Salt & Spice      1.2 kg
200g Pouch        200 pieces
Carton            10 pieces
```

---

# 10. BOM DATA MODEL

Recommended structure:

```text
boms
----
id
product_id
version
name
batch_quantity
batch_unit
expected_output
output_unit
effective_from
effective_to
is_active
created_by
created_at
updated_at
```

BOM items:

```text
bom_items
---------
id
bom_id
material_id
material_type
quantity
unit
```

Material type:

```text
RAW_MATERIAL
PACKAGING
```

The BOM must be versioned.

Do not overwrite historical BOM definitions.

Example:

```text
Murukku 200g
BOM v1
BOM v2
BOM v3
```

Historical production runs must continue pointing to the BOM version used when they were created.

---

# 11. BOM UI

Create a production/BOM management screen.

The user should be able to:

1. Select product.
2. Select/create BOM version.
3. Define batch quantity.
4. Define expected output.
5. Add raw materials.
6. Add packaging materials.
7. Enter quantity and unit.
8. Save BOM.
9. Activate/deactivate BOM.
10. View historical versions.

Example UI:

```text
------------------------------------------------
BOM — Murukku 200g
Version: 1
Status: Active

Expected Output
[ 200 ] [ packets ]

Materials
-----------------------------------------------
Material             Qty       Unit
-----------------------------------------------
Flour                40        kg
Cooking Oil          10        L
Salt & Spice Mix     1.2       kg
200g Pouch           200       pieces
Carton               10        pieces
-----------------------------------------------

[Save BOM]
```

---

# 12. PRODUCTION RUN

Create a production run module.

Production run should contain:

```text
production_runs
---------------
id
production_number
product_id
bom_id
production_date
batch_count
planned_output
actual_good_output
wastage_output
status
notes
created_by
created_at
posted_at
```

Production number:

```text
PR-2026-000001
PR-2026-000002
```

Production statuses:

```text
DRAFT
POSTED
CANCELLED
```

Only POSTED production runs affect inventory.

---

# 13. PRODUCTION RUN WORKFLOW

Production workflow:

```text
Create Production Run
        ↓
Select Product
        ↓
Select Active BOM
        ↓
Select Batch Count
        ↓
System calculates Planned Consumption
        ↓
User enters Actual Consumption
        ↓
User enters Actual Good Output
        ↓
User enters Wastage
        ↓
System calculates Variance
        ↓
System validates Stock Availability
        ↓
Post Production Run
        ↓
Raw Material Stock Decreases
        ↓
Finished Goods Stock Increases
        ↓
Variance Stored
        ↓
Cost Calculated
        ↓
Audit Log Created
```

---

# 14. PLANNED CONSUMPTION

The system must automatically calculate planned consumption.

For:

```text
1 batch
```

BOM:

```text
Flour = 40 kg
Oil = 10 L
Spice = 1.2 kg
Pouch = 200
Carton = 10
```

For:

```text
2 batches
```

planned consumption becomes:

```text
Flour = 80 kg
Oil = 20 L
Spice = 2.4 kg
Pouch = 400
Carton = 20
```

Formula:

```text
planned_quantity =
BOM_quantity × batch_count
```

---

# 15. ACTUAL CONSUMPTION

The production supervisor must be able to enter actual consumption.

Example:

```text
Material              Planned      Actual
-------------------------------------------
Flour                 40 kg        40 kg
Cooking Oil            10 L        10.5 L
Spice                  1.2 kg       1.2 kg
200g Pouch             200         194
Carton                  10           9
```

Do not automatically replace actual values with planned values.

Actual values must be explicitly entered/recorded.

---

# 16. PRODUCTION OUTPUT

Record:

```text
Expected Output
Actual Good Output
Wastage / Scrap
```

For the benchmark:

```text
Expected = 200 packets
Good = 188 packets
```

Wastage must be represented clearly.

For packaging:

```text
Pouches used = 188
Pouches damaged = 6
```

Therefore:

```text
Pouch consumption = 194
```

The system must not incorrectly assume:

```text
200 pouches consumed
```

unless the actual production record says so.

---

# 17. WASTAGE MODEL

Support production wastage separately from finished-good output.

Example:

```text
Good output:
188 packets

Damaged pouches:
6 pieces

Other production waste:
optional
```

Create a production waste/variance structure if needed:

```text
production_wastage
------------------
id
production_run_id
material_id
quantity
unit
reason
```

This allows the system to distinguish:

```text
Normal consumption
vs
Extra consumption
vs
Damaged material
vs
Production scrap
```

---

# 18. STOCK VALIDATION BEFORE POSTING

Before posting production:

Check whether sufficient stock exists for every material.

Example:

```text
Flour required: 40 kg
Available: 160 kg
Status: OK
```

If insufficient:

```text
Flour required: 40 kg
Available: 25 kg
Shortage: 15 kg
```

Block posting unless the user explicitly has permission to override.

Do not allow negative stock by default.

Display a clear error:

```text
Insufficient stock

Flour
Required: 40 kg
Available: 25 kg
Shortage: 15 kg
```

---

# 19. POST PRODUCTION TRANSACTION

Posting production must be atomic.

Within one database transaction:

```text
1. Validate production data
2. Validate BOM
3. Validate stock
4. Create production record
5. Create raw-material issue ledger movements
6. Create wastage movements where applicable
7. Create finished-goods output movement
8. Calculate and save variance
9. Calculate costing
10. Create audit log
11. Commit transaction
```

If any step fails:

```text
ROLLBACK EVERYTHING
```

Never leave partially posted production.

---

# 20. FINISHED GOODS STOCK

When production is posted:

```text
Finished Goods Stock
+
Actual Good Output
```

For benchmark:

```text
Opening Finished Goods = 50
Production Output = 188

Closing = 238
```

The system must show:

```text
50 + 188 = 238 packets
```

---

# 21. PLANNED VS ACTUAL VARIANCE ENGINE

This is one of the most important features.

For every BOM item calculate:

```text
absolute_variance =
actual - planned
```

and:

```text
percentage_variance =
((actual - planned) / planned) × 100
```

For consumption:

```text
positive percentage
=
over-consumption
```

```text
negative percentage
=
under-consumption
```

Example:

```text
Oil planned = 10 L
Oil actual = 10.5 L

Variance = +0.5 L

Variance % = +5%
```

Display:

```text
+5.00% OVER
```

---

# 22. YIELD VARIANCE

Calculate:

```text
planned output = 200
actual good output = 188
```

Formula:

```text
yield variance %
=
((actual output - planned output) / planned output) × 100
```

Result:

```text
(188 - 200) / 200 × 100
= -6%
```

Display:

```text
Yield Variance: -6.00%
Status: FLAGGED
```

---

# 23. VARIANCE TOLERANCE

Create configurable tolerance.

Default:

```text
3%
```

Examples:

```text
+2.0% → Normal
+3.0% → Threshold
+5.0% → Flagged
-2.0% → Normal
-6.0% → Flagged
```

Do not hardcode the tolerance throughout the frontend.

Store it in configuration or a system settings table.

Example:

```text
production_variance_tolerance = 3%
```

Allow authorized users to modify it.

---

# 24. VARIANCE DASHBOARD

Create a production variance screen.

Example:

```text
Production Variance

Production: PR-2026-000001
Product: Murukku 200g

Material             Planned   Actual   Variance
--------------------------------------------------
Flour                40 kg     40 kg     0%
Cooking Oil           10 L     10.5 L   +5% ⚠
Spice                1.2 kg    1.2 kg    0%
Pouch                200       194      -3%
Carton                10         9      -10% ⚠

Yield
Expected: 200
Actual:   188

Yield Variance: -6% ⚠
```

Use clear visual indicators.

---

# 25. PRODUCTION COSTING

Implement production costing.

The problem statement allows choosing a valuation method.

Choose:

**Weighted Average Cost**

unless the existing architecture already uses another clearly documented method.

Document the choice in the README/design note.

---

# 26. RAW MATERIAL COST

For each production run:

```text
material cost =
actual quantity consumed × applicable material cost
```

The material valuation should come from the selected inventory valuation method.

For example:

```text
Flour:
40 kg × ₹45/kg
= ₹1,800
```

Do not blindly use the latest purchase price if the chosen valuation method requires another rate.

---

# 27. PACKAGING COST

Packaging must also contribute to production cost.

Example:

```text
Pouch = ₹2.50
Carton = ₹15
```

If actual consumption is:

```text
194 pouches
9 cartons
```

then:

```text
Pouch cost = 194 × ₹2.50
Carton cost = 9 × ₹15
```

Include these in total production cost.

---

# 28. LABOUR COST

Production run must support labour cost.

Benchmark:

```text
Labour = ₹1,200
```

Store it separately.

Example:

```text
production_costs
----------------
production_run_id
labour_cost
power_cost
gas_cost
other_overhead
```

---

# 29. POWER / GAS / OVERHEAD

Support:

```text
Labour
Gas
Power
Other overhead
```

Benchmark:

```text
Labour = ₹1,200
Gas/Power = ₹600
```

Total overhead:

```text
₹1,800
```

Do not hide overhead inside raw-material cost.

Show it separately.

---

# 30. TOTAL PRODUCTION COST

Calculate:

```text
Raw Material Cost
+ Packaging Cost
+ Labour
+ Gas/Power
+ Other Overhead
= Total Production Cost
```

Then:

```text
Cost Per Good Packet
=
Total Production Cost / Actual Good Output
```

For the benchmark:

```text
Actual Good Output = 188 packets
```

Therefore the denominator must be:

```text
188
```

not 200.

---

# 31. COSTING SCREEN

Create a clear production costing section:

```text
Production Cost

Production:
PR-2026-000001

Product:
Murukku 200g

Raw Materials
--------------------------------
Flour              ₹1,800.00
Oil                ₹1,470.00
Spice                ₹240.00

Packaging
--------------------------------
Pouches             ₹485.00
Cartons             ₹135.00

Labour
--------------------------------
₹1,200.00

Gas / Power
--------------------------------
₹600.00

--------------------------------
Total Cost          ₹5,930.00

Good Output
188 packets

Cost / Packet
₹31.54
```

The actual number must be calculated dynamically from the database, not hardcoded.

---

# 32. COST METHOD DISPLAY

Every costing report must clearly state:

```text
Inventory Valuation:
Weighted Average Cost

Overhead Allocation:
Directly assigned to production run
```

If another method is implemented, document that method consistently.

---

# 33. PRODUCTION UI

Create a production dashboard.

Suggested sections:

```text
Production
├── Dashboard
├── Production Runs
├── New Production Run
├── BOMs
├── Raw Material Issues
├── Variance Analysis
├── Costing
└── Production Reports
```

---

# 34. PRODUCTION DASHBOARD

Show:

```text
Today's Production
This Month
Batches Completed
Good Output
Wastage
Variance Alerts
Average Cost / Packet
```

Example:

```text
Production Dashboard

Today's Runs
12

Good Output
2,348 packets

Variance Alerts
4

Average Cost / Packet
₹31.82

Material Overconsumption
7.4%
```

---

# 35. PRODUCTION RUN LIST

Columns:

```text
Production No.
Date
Product
Batches
Expected Output
Actual Output
Yield Variance
Status
Cost / Packet
```

Example:

```text
PR-2026-000001
25 Nov 2026
Murukku 200g
1
200
188
-6% ⚠
POSTED
₹31.54
```

---

# 36. PRODUCTION DETAIL PAGE

Clicking a production run should show:

```text
Production Information
----------------------
Production No.
Date
Product
BOM Version
Batch Count
Created By
Status

Material Consumption
----------------------
Material
Planned
Actual
Variance
Variance %

Output
----------------------
Expected
Good Output
Wastage

Costing
----------------------
Raw Material
Packaging
Labour
Gas/Power
Other
Total
Cost/Packet

Stock Movements
----------------------
Every movement generated by this production run

Audit History
----------------------
Who created
Who edited
Who posted
When
```

---

# 37. PRODUCTION EDITING RULES

Draft production runs can be edited.

Posted production runs must NOT be silently edited.

If changes are needed:

Use one of:

```text
Cancel production
Create reversal
Create corrected production run
```

The original transaction must remain traceable.

Every edit/post/cancel operation must create an audit event.

---

# 38. AUDIT LOGGING

Create audit events such as:

```text
PURCHASE_CREATED
PURCHASE_POSTED
PURCHASE_CANCELLED

BOM_CREATED
BOM_UPDATED
BOM_ACTIVATED
BOM_DEACTIVATED

PRODUCTION_CREATED
PRODUCTION_EDITED
PRODUCTION_POSTED
PRODUCTION_CANCELLED

STOCK_ISSUED
STOCK_RECEIVED
STOCK_ADJUSTED

VARIANCE_FLAGGED
COSTING_CALCULATED
```

Audit record:

```text
user
action
entity_type
entity_id
before_data
after_data
timestamp
ip/device metadata if already supported
```

Do not store sensitive information unnecessarily.

---

# 39. INVENTORY LEDGER UI

Create a universal stock ledger screen.

Filters:

```text
Item
Item Type
Date From
Date To
Movement Type
Reference
```

Columns:

```text
Date
Reference
Movement
Qty In
Qty Out
Balance
Unit
User
```

Example:

```text
Flour

Date        Reference          In       Out      Balance
---------------------------------------------------------
Opening     Opening Balance                      100 kg
20 Nov      PO-000001          60 kg             160 kg
25 Nov      PR-000001                    40 kg   120 kg
```

This must make the benchmark easy to verify.

---

# 40. STOCK RECONCILIATION

Create an optional but useful reconciliation service.

For each item:

```text
Ledger calculated balance
vs
Stored/current balance
```

If mismatch:

```text
Stock Reconciliation Warning
```

Example:

```text
Flour

Ledger Balance:
120 kg

Current Balance:
118 kg

Difference:
-2 kg

Status:
MISMATCH
```

This helps demonstrate that the system takes auditability seriously.

---

# 41. BENCHMARK DATA — MUST IMPLEMENT

The exact benchmark from the problem statement must work.

Seed the following data.

## Product

```text
Murukku 200g
Selling Price: ₹50
GST: 5%
```

## BOM

```text
Expected Output: 200 packets

Flour:
40 kg

Cooking Oil:
10 L

Salt and Spice Mix:
1.2 kg

200g Pouch:
200 pieces

Carton:
10 pieces
```

## Opening Stock

```text
Flour: 100 kg
Oil: 30 L
Spice Mix: 5 kg
Pouches: 500
Cartons: 30
Finished Murukku 200g: 50 packets
```

## Purchase

```text
Flour:
60 kg

Rate:
₹45/kg
```

---

# 42. BENCHMARK PRODUCTION RUN

Create:

```text
Product:
Murukku 200g

Batches:
1

Expected Output:
200 packets
```

Actual consumption:

```text
Flour:
40 kg

Oil:
10.5 L

Spice:
1.2 kg
```

Actual output:

```text
Good packets:
188
```

Packaging:

```text
Damaged pouches:
6

Cartons used:
9
```

The system must calculate the production variance automatically.

---

# 43. BENCHMARK EXPECTED RESULTS

The system must produce:

### Flour

```text
100 + 60 - 40
= 120 kg
```

### Oil

```text
30 - 10.5
= 19.5 L
```

### Finished Goods

```text
50 + 188
= 238 packets
```

### Yield

```text
188 / 200
= 94%

Yield variance:
-6%
```

### Oil

```text
Planned = 10 L
Actual = 10.5 L

Variance:
+0.5 L

Variance:
+5%
```

This must be flagged because it exceeds the default 3% tolerance.

### Pouches

The benchmark expects:

```text
500 - 188 - 6
= 306
```

Therefore the production transaction must distinguish:

```text
188 pouches used for good production
+
6 damaged pouches
=
194 pouches consumed
```

Result:

```text
306 pouches
```

### Cartons

```text
30 - 9
= 21 cartons
```

---

# 44. IMPORTANT BENCHMARK INTERPRETATION

Do not invent alternate numbers for the benchmark.

Use exactly the supplied scenario.

If your implementation uses a different accounting treatment for any quantity, document the reason clearly in the README.

The problem statement explicitly allows reasoned differences, but unexplained differences are not acceptable.

---

# 45. CONNECTION WITH PHASE 2

Phase 2 already implemented:

```text
Sales Order
→ Approval
→ Invoice
→ Dispatch
```

Phase 3 must connect the finished-goods stock generated here to Phase 2's dispatch.

Example:

```text
Production:
+188 FG

Opening:
50 FG

Total:
238 FG

Retailer A Dispatch:
-150 FG

Remaining:
88 FG
```

Do not create a second finished-goods stock system.

Both production and dispatch must use the same stock ledger.

---

# 46. STOCK FLOW AFTER PHASE 3

The final architecture should now be:

```text
PURCHASE
   ↓
RAW MATERIAL STOCK
   ↓
BOM
   ↓
PRODUCTION RUN
   ↓
RAW MATERIAL ISSUE
   ↓
ACTUAL CONSUMPTION
   ↓
GOOD OUTPUT + WASTAGE
   ↓
FINISHED GOODS STOCK
   ↓
SALES DISPATCH
   ↓
FINISHED GOODS STOCK DECREASE
```

---

# 47. API DESIGN

Follow the existing API architecture.

Add endpoints approximately like:

```text
POST   /purchases
GET    /purchases
GET    /purchases/{id}
POST   /purchases/{id}/post
POST   /purchases/{id}/cancel

GET    /boms
POST   /boms
GET    /boms/{id}
PUT    /boms/{id}
POST   /boms/{id}/activate
POST   /boms/{id}/deactivate

GET    /production-runs
POST   /production-runs
GET    /production-runs/{id}
PUT    /production-runs/{id}
POST   /production-runs/{id}/post
POST   /production-runs/{id}/cancel

GET    /production-runs/{id}/variance
GET    /production-runs/{id}/cost

GET    /inventory/ledger
GET    /inventory/balances
GET    /inventory/reconciliation

GET    /production/reports
GET    /production/variance-report
GET    /production/cost-report
```

Use proper request/response schemas.

Do not expose database models directly as API contracts.

---

# 48. SERVICE LAYER

Keep business logic out of route/controller files.

Create or extend services such as:

```text
PurchaseService
InventoryService
StockLedgerService
UnitConversionService
BOMService
ProductionService
VarianceService
CostingService
AuditService
```

Important methods could include:

```text
postPurchase()
calculatePlannedConsumption()
validateMaterialAvailability()
postProductionRun()
calculateConsumptionVariance()
calculateYieldVariance()
calculateProductionCost()
calculateCostPerPacket()
createStockMovement()
reconcileStock()
```

---

# 49. ROLE PERMISSIONS

Respect existing RBAC.

### Production Supervisor

Can:

```text
View raw material stock
Create production run
Enter actual consumption
Enter output/wastage
View BOM
View production variance
View costing
```

### Admin

Can:

```text
View production
View stock
View costing
View reports
Manage inventory where permitted
```

### Accountant

Read-only:

```text
Production reports
Stock reports
Cost reports
```

### Auditor

Read-only:

```text
Production
Stock ledger
Variance
Costing
Audit logs
```

### Owner

Can view:

```text
Production dashboard
Variance alerts
Stock
Cost per packet
Reports
```

Do not give every role unrestricted write access.

---

# 50. FRONTEND UX REQUIREMENTS

Production staff may use a tablet.

Therefore:

- large input controls
- clear labels
- minimal typing
- fast data entry
- responsive layout
- touch-friendly controls
- clear validation
- no unnecessary animations
- readable tables
- clear warning states

Use the existing O2A design system.

Do not introduce an unrelated visual style.

---

# 51. PRODUCTION ENTRY UX

The production entry screen should feel like a guided workflow.

### Step 1

```text
Product
BOM Version
Batch Count
```

### Step 2

Automatically show:

```text
Planned Consumption
```

### Step 3

Enter:

```text
Actual Consumption
```

### Step 4

Enter:

```text
Good Output
Wastage
Damaged Packaging
```

### Step 5

Show:

```text
Variance
```

### Step 6

Show:

```text
Estimated Cost
Cost / Packet
```

### Step 7

Final confirmation:

```text
Post Production
```

---

# 52. CONFIRMATION SCREEN

Before posting:

```text
Confirm Production

Product:
Murukku 200g

Expected:
200 packets

Actual:
188 packets

Yield Variance:
-6% ⚠

Material Variances:
Oil +5% ⚠

Estimated Cost:
₹X,XXX.XX

Cost / Packet:
₹XX.XX

Stock Impact:
Flour -40 kg
Oil -10.5 L
Spice -1.2 kg
Pouches -194
Cartons -9

Finished Goods:
+188 packets

[Cancel] [Post Production]
```

---

# 53. ERROR HANDLING

Handle:

```text
insufficient stock
invalid unit
inactive BOM
missing BOM
zero/negative quantity
duplicate posting
already posted production
invalid batch count
invalid output
invalid cost
```

Errors should be human-readable.

Never expose raw SQL/database errors to the user.

---

# 54. CONCURRENCY / DUPLICATE POSTING

Protect against two users posting the same production run simultaneously.

Use:

- database transactions
- row locking where appropriate
- status validation
- unique production number
- idempotency protection where appropriate

A production run must never be posted twice.

---

# 55. TESTING REQUIREMENTS

Write backend tests for:

### Unit Conversion

```text
1 kg → 1000 g
1 L → 1000 ml
```

### BOM

```text
1 batch
2 batches
5 batches
```

### Variance

```text
10 → 10.5 = +5%
200 → 188 = -6%
```

### Stock

```text
100 + 60 - 40 = 120
```

### Production

```text
50 + 188 = 238
```

### Pouches

```text
500 - 188 - 6 = 306
```

### Oil

```text
30 - 10.5 = 19.5
```

### Costing

Verify:

```text
raw material cost
packaging cost
labour
gas/power
total
cost per packet
```

### Transaction rollback

Force an error during posting and verify:

```text
No partial stock movement remains.
```

---

# 56. BENCHMARK INTEGRATION TEST

Create one automated end-to-end benchmark test.

It should:

```text
1. Load benchmark seed data
2. Create flour purchase
3. Post purchase
4. Create Murukku production run
5. Enter actual consumption
6. Enter output
7. Post production
8. Verify stock
9. Verify variance
10. Verify costing
```

Expected assertions:

```text
Flour = 120 kg
Oil = 19.5 L
Pouches = 306
Cartons = 21
Finished Goods = 238
Yield Variance = -6%
Oil Variance = +5%
```

---

# 57. REPORTS

Implement production-related reports.

### Production Report

Filters:

```text
Date range
Product
BOM
Production status
```

Columns:

```text
Production No.
Date
Product
Expected Output
Actual Output
Yield %
Yield Variance
Total Cost
Cost/Packet
```

---

# 58. PRODUCTION VARIANCE REPORT

Show:

```text
Production
Product
Material
Planned
Actual
Variance
Variance %
Status
```

Example:

```text
PR-000001
Murukku 200g
Cooking Oil
10 L
10.5 L
+0.5 L
+5%
FLAGGED
```

---

# 59. STOCK REPORT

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
Receipts
Production Issues
Wastage
Sales
Adjustments
Closing
```

Make sure the report can be reconciled to the stock ledger.

---

# 60. EXPORT

Production and inventory reports should support:

```text
CSV
Excel
PDF
```

Reuse the existing export framework if available.

Exports should contain:

- report title
- date range
- filters
- generated timestamp
- generated by
- tabular data

---

# 61. PERFORMANCE

Do not calculate the entire stock ledger inefficiently on every page load.

Use appropriate:

- database indexes
- aggregate queries
- pagination
- cached balances where justified
- proper date filtering

However, correctness must remain the priority.

---

# 62. SECURITY

Validate every operation server-side.

Do not rely on frontend role checks.

Production posting must be authorized by backend RBAC.

Prevent:

```text
unauthorized stock adjustment
unauthorized production posting
unauthorized BOM modification
unauthorized costing modification
```

---

# 63. DATA INTEGRITY

Use database constraints wherever appropriate.

Examples:

```text
quantity > 0
batch_count > 0
expected_output > 0
unique production number
unique BOM version per product
valid foreign keys
valid status transitions
```

Do not rely only on frontend validation.

---

# 64. MIGRATIONS

Create proper database migrations.

Do not modify production schema manually.

Migration must work from a fresh Phase 1/2 database.

Document:

```text
migration command
seed command
test command
```

---

# 65. SEED DATA

Extend the existing seed script.

It must load:

### Raw Materials

```text
Flour
Cooking Oil
Salt and Spice Mix
```

### Packaging

```text
200g Pouch
Carton
```

### Product

```text
Murukku 200g
```

### BOM

```text
40 kg Flour
10 L Oil
1.2 kg Spice
200 Pouches
10 Cartons
Expected 200 packets
```

### Opening Stock

```text
Flour 100 kg
Oil 30 L
Spice 5 kg
Pouches 500
Cartons 30
Finished Goods 50
```

### Purchase

```text
60 kg Flour @ ₹45/kg
```

The benchmark must be reproducible from a clean database.

---

# 66. README UPDATE

Update README with:

## Production Architecture

Explain:

```text
BOM
→ planned consumption
→ actual consumption
→ stock issue
→ finished goods output
→ variance
→ costing
```

## Inventory Valuation

Explain the selected method.

Example:

```text
Weighted Average Cost
```

## Overhead Allocation

Explain:

```text
Labour and gas/power are directly assigned to the production run.
```

## Variance

Explain:

```text
Variance %
=
(actual - planned) / planned × 100
```

## Stock

Explain:

```text
Stock is ledger-based.
```

## Benchmark

Include actual benchmark results.

---

# 67. DESIGN NOTE UPDATE

Update the 2-page design note if it already exists.

Include:

```text
Production ER relationships
BOM structure
Production Run structure
Stock Ledger
Variance calculation
Costing method
Unit conversion
Audit trail
```

Keep it concise.

---

# 68. DOCUMENT ASSUMPTIONS

Clearly document assumptions such as:

```text
Inventory valuation:
Weighted Average Cost

Overhead:
Directly assigned per production run

Packaging:
Actual consumption + damaged packaging recorded separately

Finished goods:
Only good output enters finished goods inventory

Wastage:
Recorded separately from good output
```

Do not hide assumptions inside code.

---

# 69. UI QUALITY

The system should look like a serious small-business ERP rather than a college CRUD project.

Use:

- consistent spacing
- clear typography
- clean cards
- professional tables
- status badges
- meaningful empty states
- confirmation dialogs
- loading states
- error states
- responsive layout
- accessible forms

Do not over-design the production floor interface.

Clarity is more important than decoration.

---

# 70. DO NOT IMPLEMENT YET

Do NOT fully implement Phase 4 features yet.

Do not turn Phase 3 into the complete accounting/reporting system.

Phase 4 will handle the remaining:

```text
Payments
Receivables
Outstanding
Ageing
Monthly audit reports
Owner dashboard
Final reporting
Audit completion
```

Phase 3 should provide the production, inventory and costing foundation required by Phase 4.

---

# 71. PHASE 3 COMPLETION CRITERIA

Phase 3 is complete only when all of the following work:

### BOM

- [ ] Product BOM exists
- [ ] BOM versioning works
- [ ] Raw materials supported
- [ ] Packaging supported
- [ ] Expected yield supported

### Purchase

- [ ] Purchase can be created
- [ ] Purchase can be posted
- [ ] Posted purchase creates stock receipt
- [ ] Purchase cost is recorded

### Production

- [ ] Production run can be created
- [ ] BOM selected
- [ ] Planned consumption calculated
- [ ] Actual consumption entered
- [ ] Actual output entered
- [ ] Wastage entered
- [ ] Stock availability checked
- [ ] Production posted atomically

### Inventory

- [ ] Raw material stock decreases
- [ ] Packaging stock decreases
- [ ] Finished goods increase
- [ ] Ledger movement created
- [ ] Source document linked
- [ ] Stock balance is correct

### Variance

- [ ] Material variance calculated
- [ ] Yield variance calculated
- [ ] Tolerance configurable
- [ ] Alerts shown

### Costing

- [ ] Raw material cost
- [ ] Packaging cost
- [ ] Labour
- [ ] Gas/power
- [ ] Total production cost
- [ ] Cost per good packet

### Audit

- [ ] Production audit trail
- [ ] Stock audit trail
- [ ] BOM audit trail
- [ ] Posting events logged

### Reports

- [ ] Production report
- [ ] Variance report
- [ ] Stock report
- [ ] Ledger report
- [ ] CSV/Excel export
- [ ] PDF export where framework supports it

### Testing

- [ ] Unit conversion tests
- [ ] Variance tests
- [ ] Stock tests
- [ ] Costing tests
- [ ] Transaction rollback test
- [ ] Benchmark integration test

---

# 72. MANDATORY BENCHMARK ACCEPTANCE TEST

Before declaring Phase 3 complete, execute this exact scenario:

```text
Opening:

Flour        100 kg
Oil           30 L
Spice          5 kg
Pouches      500
Cartons       30
Finished FG   50
```

Purchase:

```text
Flour +60 kg @ ₹45/kg
```

Production:

```text
Flour       40 kg
Oil         10.5 L
Spice        1.2 kg

Expected:
200 packets

Actual good:
188 packets

Damaged pouches:
6

Cartons:
9
```

Verify:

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
238

Yield Variance:
-6%

Oil Consumption Variance:
+5%
```

The UI must visibly show the variance flags.

---

# 73. FINAL DEMO FLOW FOR PHASE 3

Prepare the application so this can be demonstrated smoothly:

```text
Login as Production Supervisor
        ↓
Open Raw Material Stock
        ↓
Show opening stock
        ↓
Show purchase
        ↓
Post 60kg flour purchase
        ↓
Open Murukku BOM
        ↓
Show BOM
        ↓
Create Production Run
        ↓
Select Murukku 200g
        ↓
Select BOM v1
        ↓
Enter actual consumption
        ↓
Enter 188 good packets
        ↓
Enter 6 damaged pouches
        ↓
Enter 9 cartons
        ↓
Review variance
        ↓
Show Oil +5%
        ↓
Show Yield -6%
        ↓
Post Production
        ↓
Show Raw Material Stock
        ↓
Show Finished Goods Stock = 238
        ↓
Open Production Costing
        ↓
Show cost per packet
        ↓
Open Stock Ledger
        ↓
Show every movement
        ↓
Open Production Variance Report
```

---

# 74. DEVELOPMENT APPROACH

Implement in this order:

### Step 1
Inspect existing Phase 1 and Phase 2 architecture.

### Step 2
Implement database migrations.

### Step 3
Implement purchase/receipt functionality if missing.

### Step 4
Implement unit conversion service.

### Step 5
Implement BOM versioning.

### Step 6
Implement production run creation.

### Step 7
Implement actual consumption/output/wastage.

### Step 8
Implement atomic stock movements.

### Step 9
Implement variance engine.

### Step 10
Implement costing engine.

### Step 11
Implement production UI.

### Step 12
Implement inventory ledger UI.

### Step 13
Implement reports and exports.

### Step 14
Implement audit logging.

### Step 15
Implement benchmark integration test.

### Step 16
Run full regression tests for Phase 1 + Phase 2 + Phase 3.

---

# 75. CRITICAL QUALITY RULE

Do not optimize for number of screens.

Optimize for:

```text
Correctness
Traceability
Data integrity
Production workflow
Stock accuracy
Variance calculation
Cost accuracy
Auditability
```

A smaller production module that produces correct numbers is better than a visually impressive module with incorrect inventory.

---

# 76. FINAL REQUIREMENT

At the end of implementation, provide:

```text
1. Summary of Phase 3 changes
2. Database migrations created
3. API endpoints added
4. Frontend pages/components added
5. Services added
6. Tests added
7. Benchmark test results
8. Exact commands to migrate
9. Exact commands to seed
10. Exact commands to run tests
11. Any assumptions made
12. Any known limitations
```

Do not claim completion unless the benchmark scenario actually passes.

**Build Phase 3 completely and integrate it with the existing O2A Phase 1 + Phase 2 implementation.**