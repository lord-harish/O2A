# O2A (Order to Audit) — Architecture & Design Note

**System Scope:** Complete 4-Phase Integrated System (Master Data → Sales & GST → Production & Costing → Payments, Receivables & Audit)  
**Target Enterprise:** Small-to-Medium Indian Food & Snack Manufacturer  

---

## 1. Unified Architecture & Data Model
O2A operates on one normalized SQLite/PostgreSQL transactional schema linking procurement, manufacturing, distribution, accounting, and audit:
- **Master & Control**: `users`, `roles`, `customers`, `suppliers`, `products`, `product_prices`, `raw_materials`, `packaging_materials`, `boms`, `bom_items`, `company_settings` (configurable tax state, GSTIN, `production_variance_tolerance`, `default_payment_terms_days`).
- **Procure-to-Produce**: `purchases` + `purchase_items` → `production_runs` + `production_consumptions` + `production_wastage` + `production_costs`.
- **Order-to-Collection**: `sales_orders` + `sales_order_items` → `invoices` (with `due_date`) + `invoice_items` → `dispatches` + `dispatch_items` → `payments` + `payment_allocations` → `credit_notes`.
- **Ledger & Audit**: `stock_movements`, `stock_balances`, `audit_logs`, `report_snapshots`.

---

## 2. Core Workflows: Sales, Production & Inventory Ledger
1. **Sales Loop**: Salesman captures order → Admin approves after real-time FG availability & reservation check → Sequential FY GST Invoice (`INV/YYYY-YY/NNNNNN`) computes intra-state `CGST + SGST` vs inter-state `IGST` via `tax_service.py` → Posting Dispatch writes `-DISPATCH` FG movements atomically.
2. **Production Loop**: Supervisor selects active `BOM vN` + `batch_count`; planned material requirements scale deterministically in `Decimal` via `unit_service.py` (`kg ↔ g`, `L ↔ ml`). Posting checks `StockBalance` sufficiency before writing `-PRODUCTION_ISSUE`, `-WASTAGE`, and `+PRODUCTION_OUTPUT` ledger entries.
3. **Inventory Ledger**: Every inflow (`OPENING_STOCK`, `PURCHASE_RECEIPT`, `PRODUCTION_OUTPUT`, `SALES_RETURN`) and outflow (`PRODUCTION_ISSUE`, `WASTAGE`, `DISPATCH`) is immutable in `stock_movements` and atomically mirrored into `stock_balances` (`current_quantity`, `weighted_avg_cost`).

---

## 3. Costing, Variance, Payments, Receivables & GST
- **Weighted Average Cost (WAC) & Overhead**: `new_wac = (prev_qty × prev_wac + inflow_qty × inflow_cost) / (prev_qty + inflow_qty)`. Batch costing sums RM + Packaging WAC values plus direct `production_costs` (`labour + gas + power + other_overhead`) → `cost_per_packet = total_production_cost / actual_good_output`; margin report compares selling price vs cost/packet.
- **Variance**: Material & Yield variance % flagged automatically when `|variance| > production_variance_tolerance` (default `3%`).
- **Payments & Receivables**: Multi-invoice and partial allocations enforced server-side (`allocated <= payment.amount` and `allocated <= invoice.outstanding`). `Outstanding = Grand Total - Allocated Posted Payments - Posted Credit Notes`. Ageing categorizes open balances into `Current`, `1–30`, `31–60`, `61–90`, and `90+` days past `due_date`. Customer statements provide chronological Debit/Credit running balances.
- **Credit Notes**: Preserves original posted invoices (`CREDITED`). Strictly separates **Financial Credit Notes** (AR reduction only) from **Sales Returns** (restores `+SALES_RETURN` FG stock).
- **GST Reporting**: Structured outward-supply export (`GSTIN`, place of supply, tax type, `B2B`/`B2C` split, rate summary) explicitly labelled for internal GSTR-1/3B preparation.

---

## 4. Audit Trail & Cross-Module Reconciliation
- Every creation, posting, approval, allocation, reversal, and report generation logs immutable `audit_logs` (`actor`, `timestamp`, `old_values`, `new_values`) with upstream/downstream traceability (`Order ↔ Invoice ↔ Dispatch ↔ Stock`, `Payment ↔ Invoice ↔ Customer`, `Run ↔ BOM ↔ Stock`).
- `/api/reconciliation` continuously verifies invariants (`Sales ↔ Dispatch`, `Dispatch ↔ Stock`, `Purchase ↔ Stock`, `Production ↔ Stock`, `Production ↔ Costing`, `Invoice ↔ Payments`, `StockBalance ↔ Ledger`, uniqueness & non-negativity). Month-End Closing evaluates readiness and bundles all 12 reports (`xlsx` + `pdf`) into a 1-click ZIP package.
