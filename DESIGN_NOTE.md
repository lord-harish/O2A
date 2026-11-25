# O2A (Order to Audit) — Architecture & Design Note

**System Scope:** Phase 1 (Foundation & Master Data) · Phase 2 (Sales → GST Invoice → Dispatch) · Phase 3 (Purchases → Production → Costing & Variance)  
**Target Enterprise:** Small-to-Medium Indian Food & Snack Manufacturer  

---

## 1. End-to-End Architecture Overview

O2A connects raw material procurement and factory floor manufacturing directly to finished goods inventory, customer order fulfillment, GST billing, and financial-grade auditability in one unified PostgreSQL/SQLite transactional core:

```
[Supplier Purchase] ─(POST)─▶ stock_movements (+PURCHASE_RECEIPT) ─▶ stock_balances (WAC updated)
                                        │
[Active BOM vN] ────▶ [Production Run] ─(POST)─▶ stock_movements (-PRODUCTION_ISSUE, -WASTAGE)
                                              └─▶ stock_movements (+PRODUCTION_OUTPUT FG)
                                              └─▶ Variance & Cost/Packet calculated
                                        │
[Sales Order] ─▶ [Approve] ─▶ [GST Invoice] ─▶ [Dispatch] ─▶ stock_movements (-DISPATCH FG)
```

Every state transition (`PURCHASE_POSTED`, `PRODUCTION_POSTED`, `PRODUCTION_CANCELLED`, `ORDER_APPROVED`, `INVOICE_CREATED`, `DISPATCH_POSTED`) emits immutable `audit_logs` records capturing actor, timestamp, entity ID, and before/after payloads.

---

## 2. Inventory & Unit Precision Design

1. **Unified Stock Ledger (`stock_movements`)**: Every physical stock change across `RAW_MATERIAL`, `PACKAGING`, and `FINISHED_GOOD` is recorded as an immutable signed ledger row (`+` inflow, `-` outflow) with `unit_cost`, `total_cost`, and source reference (`PURCHASE`, `PRODUCTION`, `DISPATCH`, `OPENING`, `ADJUSTMENT`).
2. **Cached Balance with Drift Reconciliation (`stock_balances`)**: `StockBalance` maintains O(1) read performance for `current_quantity` and `weighted_avg_cost`, synchronized inside the same DB transaction as every `stock_movements` insert. `/api/inventory/reconciliation` computes `SUM(stock_movements.quantity) - stock_balances.current_quantity` per item to detect cache drift immediately.
3. **Decimal Unit Normalization (`unit_service.py`)**: All internal balances are normalized to base units (`g` for mass, `ml` for liquid volume, `piece` for packaging, `packet` for finished goods) using `Decimal` arithmetic (`1 kg = 1000 g`, `1 L = 1000 ml`). User-facing balances and costs convert cleanly back to display units (`kg`, `L`).

---

## 3. Production Variance & Batch Costing Design

1. **Versioned BOM & Scaling**: A `ProductionRun` references an active `BOM` (`version >= 1`). Planned material usage scales deterministically (`planned_qty = bom_item.quantity × batch_count`), supporting multi-batch runs (`1`, `2`, `5`, etc.) without mutating master recipes.
2. **Variance Calculation & Alerting (`variance_service.py`)**:
   - Material Variance `% = ((actual_used + damaged - planned) / planned) × 100`
   - Yield Variance `% = ((actual_good_output - expected_output) / expected_output) × 100`
   - Flagging rule: `|variance_pct| > company_settings.production_variance_tolerance` (default `3.00%`).
3. **Weighted Average Costing (WAC) & Direct Overhead (`costing_service.py`)**:
   - On purchase/opening receipt: `new_wac = (prev_qty × prev_wac + inflow_qty × inflow_cost) / (prev_qty + inflow_qty)`.
   - On posting a production run, all raw material and packaging issues (including damaged pouches/cartons recorded as consumption/wastage) are costed at prevailing base-unit WAC.
   - Direct overheads (`labour_cost`, `gas_cost`, `power_cost`, `other_overhead`) are summed in `production_costs`.
   - `cost_per_packet = round((material_cost + packaging_cost + overhead_cost) / actual_good_output, 2)`.
   - The resulting unit cost feeds the `PRODUCTION_OUTPUT` finished-goods movement, updating Finished Goods WAC automatically.

---

## 4. Transactional Atomicity & Reversibility

- **Insufficient Stock Guard**: Before any ledger rows are written on `POST /api/production-runs/{id}/post`, all required raw and packaging quantities are checked in base units against `StockBalance`. Any shortfall aborts the transaction cleanly (`400 Bad Request`) with zero partial movements.
- **Controlled Reversal**: Posted runs cannot be deleted or edited; cancelling a posted run requires a mandatory `reason` and generates compensating opposite-sign ledger entries (`PRODUCTION_REVERSAL`), restoring raw materials, packaging, and finished goods balances while preserving the full audit trail.

---

## 5. Security, Auth & Reporting

- **Authentication**: Firebase ID token verification (when configured) seamlessly federated with local RBAC roles (`ADMIN`, `PRODUCTION`, `SALESMAN`, `ACCOUNTANT`, `OWNER`, `AUDITOR`), plus HS256 JWT fallback and bcrypt hashing.
- **Reporting & Exports**: JSON APIs + downloadable **CSV** and formatted **ReportLab PDF** exports across Production, Material Variance, Batch Costing, and Stock Summary reports, ready for factory supervisors, accountants, and auditors.
