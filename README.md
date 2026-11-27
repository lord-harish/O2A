# O2A — Order to Audit

> **From Order to Audit** — Integrated Business Management System for Packaged-Food Manufacturing.

---

## 1. Project Overview

O2A (Order to Audit) is a full-stack business management application built for a small packaged-food manufacturing company. Phase 1 establishes the authenticated foundation, role-based access control, audit logging, and core master data modules required for downstream sales, production, inventory, and financial audit workflows.

---

## 2. Problem Being Solved

Small food manufacturers commonly struggle with disconnected spreadsheets across field sales, raw-material procurement, recipe management, production tracking, and GST billing. O2A unifies these operations on a single relational database so that every order, recipe, batch, and dispatch can be traced cleanly from order to audit.

---

## 3. Architecture

- **Frontend:** React + TypeScript + Vite + Tailwind CSS + TanStack Query + React Hook Form + Zod (desktop-first admin/production workspace, responsive mobile navigation for field salesmen).
- **Backend:** FastAPI + SQLAlchemy 2.0 + Pydantic v2 + Alembic, with strict separation between API routers, Pydantic validation schemas, business-logic services, and ORM models.
- **Database:** PostgreSQL (production via Docker Compose) / SQLite (local development fallback).
- **Authentication & Audit:** Google Firebase Authentication (Email/Password + Google Sign-In + Password Reset) with backend Firebase ID token verification, O2A RBAC role enforcement (`RoleChecker` + optional Firebase custom claims sync), bcrypt fallback for local dev, and immutable `audit_logs` records.

---

## 4. Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router v6, TanStack Query v5, React Hook Form, Zod, Axios, Lucide React
- **Backend:** Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, python-jose, passlib (bcrypt), pytest

---

## 5. Project Structure

```text
o2a/
├── backend/
│   ├── app/
│   │   ├── api/            # REST endpoints (auth, users, masters, bom, dashboard, audit_logs)
│   │   ├── core/           # Config, database session, JWT security, RBAC dependencies
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic validation & serialization schemas
│   │   ├── services/       # Business rules, unit conversions, GST helpers, audit logging
│   │   └── main.py         # FastAPI application entrypoint
│   ├── migrations/         # Alembic migration scripts
│   ├── tests/              # Automated pytest suite
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Design system UI components & navigation shell
│   │   ├── contexts/       # AuthContext & ToastContext
│   │   ├── layouts/        # AppLayout & AuthLayout
│   │   ├── pages/          # Dashboard, Master lists/forms, BOM builder, Users, Audit Logs
│   │   ├── router/         # Protected & role-guarded routes
│   │   ├── services/       # Axios API client & entity services
│   │   ├── types/          # Shared TypeScript interfaces
│   │   └── utils/          # Currency/date formatting & Zod schemas
│   └── package.json
├── seed/
│   └── seed_data.py        # Repeatable seed script with benchmark Murukku 200 g BOM
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 6. Database Design

Relational schema with UUID primary keys, foreign-key constraints, indexes, and UTC timestamps:

- `users`, `roles`, `user_roles` — Identity & role assignments
- `customers` — Retailers & distributors with GSTIN validation
- `products`, `product_prices` — Finished goods, configured GST rates, HSN codes, and effective-dated price history
- `raw_materials`, `packaging_materials` — Separated food ingredients and packaging materials with base units and reorder levels
- `suppliers` — Vendor master prepared for future purchase workflows
- `boms`, `bom_items` — Versioned Bills of Materials referencing `products`, `raw_materials`, and `packaging_materials`
- `audit_logs` — Append-only audit trail (`CREATE`, `UPDATE`, `ACTIVATE`, `DEACTIVATE`, `LOGIN`, `LOGOUT`)

---

## 7. Authentication & Roles

| Role | Access in Phase 1 |
| --- | --- |
| `ADMIN` | Full master data (Customers, Products, Raw & Packaging Materials, Suppliers, BOMs), Users, Audit Logs |
| `SALESMAN` | View Customers and Products (no access to production, materials, suppliers, or users) |
| `PRODUCTION` | Raw Materials, Packaging Materials, BOMs, read Products (no user management or financial config) |
| `ACCOUNTANT` | Dashboard, read Customers, Products, and Audit Logs (prepared for Phase 2/4 financial reports) |
| `OWNER` | Dashboard, read Customers, Products, and Audit Logs (prepared for executive analytics) |
| `AUDITOR` | Dashboard, read Customers, Products, and Audit Logs (prepared for compliance reports) |

---

## 8. Local Setup

```bash
cd d:\O2A
copy .env.example .env
```

Optional PostgreSQL with Docker:

```bash
docker compose up -d
```

---

## 9. Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `DATABASE_URL` | SQLAlchemy database URL | `sqlite:///./o2a.db` |
| `SECRET_KEY` | JWT signing secret | `dev-secret-key-change-in-production` |
| `ALGORITHM` | JWT signing algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token expiry in minutes | `480` |
| `CORS_ORIGINS` | Allowed frontend origins | `["http://localhost:5173"]` |
| `FIREBASE_PROJECT_ID` | Firebase Project ID for ID token verification | `o2a-f25ff` |
| `FIREBASE_CREDENTIALS_PATH` | Optional path to Firebase service account JSON (for custom claims & user sync) | `None` |

### Firebase Console Setup

1. In Firebase Console (`o2a-f25ff`), open **Authentication → Sign-in method** and enable **Email/Password** and **Google**.
2. Create users in Firebase Authentication matching O2A user emails (e.g., `admin@o2a.com`), or sign in with Google using an email provisioned by an Admin in O2A User Management.
3. On first Firebase sign-in, O2A automatically verifies the Firebase ID token, links `firebase_uid` to the provisioned user record, and enforces O2A RBAC roles.
4. *(Optional)* Download a Firebase service account JSON key and set `FIREBASE_CREDENTIALS_PATH` in `.env` to enable automatic custom-claims role sync and user status sync via `firebase-admin`.

---

## 10. Database Migration

From `backend/`:

```bash
alembic upgrade head
```

---

## 11. Seed Data

From the project root (`d:\O2A`):

```bash
python -m seed.seed_data
```

Seeds all 6 roles, 6 test users, sample customers (including Retailer A in Tamil Nadu and Distributor B in Karnataka), products (including Murukku 200 g at ₹50 with 5% GST), raw materials, packaging materials, suppliers, and the benchmark **Murukku 200 g** BOM (40 kg Flour, 10 L Cooking Oil, 1.2 kg Salt and Spice Mix, 200 pcs 200 g Pouch, 10 pcs Carton → 200 packets).

---

## 12. Running Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` to `http://localhost:8000`.

---

## 13. Running Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API documentation is available at `http://localhost:8000/docs`.

Running backend tests:

```bash
cd backend
pytest tests/ -v
```

---

## 13A. Deploying to Vercel

O2A is configured via root [vercel.json](vercel.json) to deploy both the Vite frontend (`frontend/dist`) and the FastAPI serverless API (`api/index.py`) in a single Vercel project:

1. Import the repository into Vercel with **Root Directory** left as `.` (repo root).
2. Configure environment variables in **Vercel Project Settings → Environment Variables**:
   - `DATABASE_URL`: Managed PostgreSQL connection string (e.g. Neon, Supabase, or Vercel Postgres). (`postgres://` and `postgresql://` URLs are automatically normalized to `postgresql+psycopg://`).
   - `SECRET_KEY`: Strong random JWT signing secret.
   - `AUTO_SEED_DEMO`: Set to `true` on initial deploy if you want O2A to automatically seed the demo roles/users/data into an empty database.
   - `FIREBASE_PROJECT_ID` (defaults to `o2a-f25ff`) and optionally `FIREBASE_SERVICE_ACCOUNT_JSON`.
3. Add your deployed Vercel domain (`https://<your-app>.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains** if using Google sign-in.
4. *(Alternative split deploy)*: If you deploy only `frontend/` on Vercel (Root Directory = `frontend`) against an external FastAPI host, [frontend/vercel.json](frontend/vercel.json) handles SPA routing and you can set `VITE_API_URL=https://<your-backend-host>/api` in Vercel.

---

## 14. Test Credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@o2a.com` | `password123` |
| Salesman | `sales@o2a.com` | `password123` |
| Production | `production@o2a.com` | `password123` |
| Accountant | `accountant@o2a.com` | `password123` |
| Owner | `owner@o2a.com` | `password123` |
| Auditor | `auditor@o2a.com` | `password123` |

---

## 15. Phase 1, Phase 2 & Phase 3 Features

### Phase 1 (Foundation & Master Data)
- Secure Firebase Authentication + local JWT fallback + bcrypt password hashing + login/logout audit events
- Role-based route guards (backend `RoleChecker` + frontend `ProtectedRoute` + 403 Access Denied view)
- Role-aware Dashboard displaying live master-data & sales counts and system health status
- User management foundation (Admin only)
- Customer Master (search, type/status filters, GSTIN validation, activate/deactivate, customer sales summary)
- Product Master (pack size, decimal-safe pricing, effective-dated `product_prices` history, GST rate & HSN)
- Raw Material Master & Packaging Material Master (separated inventory masters, unit validation, reorder levels)
- Supplier Master
- Versioned BOM Master (raw + packaging items, version cloning with automatic superseding of prior active version, activate/deactivate endpoints)
- Read-only Audit Log viewer

### Phase 2 (Sales → Order → Approval → GST Invoice → Dispatch)
- Mobile-first Salesman quick order entry (Customer selection → Product quantity stepper → Server-calculated Review → Submit)
- Controlled order lifecycle (`DRAFT` → `SUBMITTED` → `UNDER_REVIEW` → `APPROVED` / `REJECTED` → `INVOICED` → `PARTIALLY_DISPATCHED` / `DISPATCHED`)
- Configurable Company & GST Settings (place-of-supply intra-state CGST+SGST vs inter-state IGST via `TaxService`, plus configurable `production_variance_tolerance`)
- Ledger-based Finished Goods Stock (`stock_movements`) with reservation checks to prevent over-commitment and negative stock
- Sequential financial-year GST Invoices (`INV/2026-27/000001`), ReportLab PDF download, secure tokenized sharing link, and controlled cancellation
- Atomic Dispatch posting that writes negative `DISPATCH` stock movements and updates order status

### Phase 3 (Purchases, Production Runs, Inventory Ledger, Costing & Variance)
- **Raw Material & Packaging Purchases (`/api/purchases`)**: Multi-item receipts (`DRAFT` → `POSTED` / `CANCELLED`), automatic stock inflow ledger entries (`PURCHASE_RECEIPT`), and Weighted Average Cost recalculation.
- **Unit Conversion Engine (`unit_service.py`)**: Exact `Decimal` conversion between `kg ↔ g` (`1 kg = 1000 g`) and `L ↔ ml` (`1 L = 1000 ml`), plus base-unit cost scaling.
- **Production Run Workflow (`/api/production-runs`)**: BOM-scaled planned quantities (`BOM item qty × batch_count`), editable actual usage & damaged packaging/wastage in `DRAFT`, atomic `POSTED` execution blocking insufficient stock, and `CANCELLED` reversal restoring all ledger movements.
- **Variance Engine (`variance_service.py`)**: Per-material consumption variance `(Actual - Planned) / Planned × 100` and batch yield variance `(Actual Output - Expected Output) / Expected Output × 100`, automatically flagged when `|Variance %| > production_variance_tolerance` (default `3.00%`).
- **Batch Costing Engine (`costing_service.py`)**: Weighted Average Cost material/packaging valuation + direct batch overheads (`labour_cost + gas_cost + power_cost + other_overhead`) → `cost_per_packet = total_production_cost / actual_good_output`.
- **Universal Stock Ledger & Reconciliation (`/api/inventory/*`)**: Chronological movement history with running balance, real-time balances (`StockBalance`), and `StockBalance` vs `SUM(StockMovement)` drift reconciliation.
- **Production, Variance, Cost & Stock Reports (`/api/reports/*`)**: Filterable tables with one-click CSV and ReportLab PDF exports.

---

## 16. Phase 3 Architecture, Accounting & Benchmark

### Weighted Average Cost (WAC) Formula
For every positive inflow (`OPENING_STOCK`, `PURCHASE_RECEIPT`, `ADJUSTMENT_IN`):
- `new_wac = (existing_qty × existing_wac + inflow_qty × inflow_unit_cost) / (existing_qty + inflow_qty)`
- Issues (`PRODUCTION_ISSUE`, `WASTAGE`, `DISPATCH`) value stock at the current `weighted_avg_cost` without changing WAC.

### Overhead Allocation & Costing Rule
- Direct batch overhead (`labour_cost`, `gas_cost`, `power_cost`, `other_overhead`) is captured explicitly per Production Run and stored in `production_costs`.
- `total_production_cost = total_material_cost + total_packaging_cost + total_overhead_cost`
- `cost_per_packet = round(total_production_cost / actual_good_output, 2)`

### Benchmark Verification Summary (Sections 61 & 62)
1. **Opening Inventory**: Flour `100 kg @ ₹45/kg`, Oil `30 L @ ₹140/L`, Spice `5 kg @ ₹200/kg`, 200 g Pouch `500 pcs @ ₹2.50/pc`, Carton `30 pcs @ ₹15/pc`, Finished Murukku 200 g `50 packets`.
2. **Purchase (`PO-2026-000001`)**: `+60 kg Flour @ ₹45/kg` → Flour = `160 kg @ ₹45/kg`.
3. **Production Run (1 Batch Murukku 200 g, expected `200`)**:
   - Consumption: Flour `40 kg` (`0.00%`), Oil `10.5 L` (`+5.00% FLAGGED`), Spice `1.2 kg` (`0.00%`), Pouches `188` used + `6` damaged = `194` (`-3.00%`, within threshold), Cartons `9` (`-10.00% FLAGGED`).
   - Output: `188` good packets + `12` wastage → Yield `94.00%`, Yield Variance `-6.00% FLAGGED`.
   - Costing: RM `₹3,510.00` + Packaging `₹620.00` + Overhead `₹1,800.00` (`₹1,200` Labour + `₹600` Gas/Power) = **`₹5,930.00` total**, **`₹31.54 / packet`**.
   - Closing Stock: Flour `120 kg`, Oil `19.5 L`, Spice `3.8 kg`, Pouches `306`, Cartons `21`, Finished Murukku `50 + 188 = 238 packets`.
4. **Sales Continuity**: Retailer A order `150 packets` (`₹7,875.00` incl. CGST+SGST) dispatched → `88 packets` remaining; Distributor B order `120 packets` flags **`32 packets` shortage**.

### Assumptions & Scope Boundaries
- Inventory valuation uses **Weighted Average Cost (WAC)** in base units (`g`, `ml`, `piece`, `packet`).
- Master packing ratio between packets and cartons is modelled via BOM planned carton quantity (`10 cartons / 200 packets`), while actual carton usage (`9`) captures real floor variance independently.
- Database migrations (`0001` through `0005`) can be applied cleanly on a fresh database via:
  ```bash
  cd backend
  alembic upgrade head
  cd ..
  python -m seed.seed_data
  ```

---

## 17. Phase 4 (Payments, Receivables, GST Reporting, Reconciliation & Audit)

### End-to-End Architecture
O2A links two transactional loops into a single unified inventory, financial, and audit truth layer:
- **Order-to-Collection Loop**: `Sales Order` → `Approval` → `GST Invoice (with due_date)` → `Dispatch (-FG Stock)` → `Payment` & `Multi-Invoice Allocation` → `Receivables` & `5-Bucket Ageing` → `Month-End Audit`
- **Procure-to-Costing Loop**: `Purchase (+RM/Pkg Stock & WAC)` → `BOM vN` → `Production Run (-RM/Pkg Issues & Wastage, +FG Output)` → `Variance & Batch Costing` → `Finished Goods Valuation & Margin`

### Key Phase 4 Financial & Audit Rules
- **Payments & Multi-Invoice Allocations (`/api/payments`)**: `DRAFT` / `POSTED` / `CANCELLED` lifecycle across `CASH`, `BANK_TRANSFER`, `UPI`, `CHEQUE`, `CARD`, `OTHER`. Only `POSTED` payments reduce receivables; server-side validation blocks negative/zero payments, cross-customer allocations, cancelled invoices, and over-allocation. Reversals preserve immutable payment records (`status = "CANCELLED"` with reason & audit trail).
- **Receivables, Customer Statements & Ageing (`/api/receivables/*`)**: Transaction-derived `Outstanding = Grand Total - Allocated Posted Payments - Posted Credit Notes`, with invoice statuses (`UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `CREDITED`, `CANCELLED`), Debit/Credit customer statements, and 5 ageing buckets (`Current`, `1–30`, `31–60`, `61–90`, `90+` days past `due_date`, default 30-day payment terms configurable in Settings).
- **Credit Notes (`/api/credit-notes`)**: Preserves original posted invoices (`CREDITED` when settled). Distinguishes **Financial Credit Notes** (adjusts AR only, zero stock movement) from **Sales Returns** (`credit_type="SALES_RETURN"`, optional `restock_items=True` writing `SALES_RETURN` `+FG` stock movements).
- **Unified Reports & 12-File Monthly Audit Package (`/api/reports/*`)**: Sales Register, Customer/Product Sales, GST Outward Supplies (GSTR-1/GSTR-3B structured internal export with B2B/B2C & rate/place-of-supply breakdowns), Purchase Register, Stock Summary, Stock Ledger, Production, Variance, Costing & Margin, Payments, Receivables, Ageing, and 1-click **ZIP Archive (`24` formatted `.xlsx` + `.pdf` files)**.
- **Owner Dashboard & Cross-Module Reconciliation (`/api/dashboard/owner`, `/api/reconciliation`)**: Live SQL-aggregated KPIs and automated invariant checks (`Sales ↔ Dispatch`, `Dispatch ↔ Stock`, `Purchase ↔ Stock`, `Production ↔ Stock`, `Production ↔ Costing`, `Invoice ↔ Payments`, `StockBalance ↔ StockLedger`, duplicate/orphan/GST checks).

### Benchmark Verification Table (Phases 1–4)
| Check | Expected | Actual (Verified) | Status |
|---|---|---|---|
| Flour Closing Stock | `120 kg` | `120.0 kg` | ✓ |
| Cooking Oil Closing Stock | `19.5 L` | `19.5 L` | ✓ |
| Pouches Closing Stock | `306 pcs` | `306.0 pcs` | ✓ |
| Cartons Closing Stock | `21 pcs` | `21.0 pcs` | ✓ |
| Finished Goods Post-Production | `238 pkts` | `238.0 pkts` | ✓ |
| Finished Goods Post-Dispatch | `88 pkts` | `88.0 pkts` | ✓ |
| Yield Variance (`188 / 200`) | `-6.0% (FLAGGED)` | `-6.0% (yield_flagged=True)` | ✓ |
| Oil Variance (`10.5 L / 10 L`) | `+5.0% (FLAGGED)` | `+5.0% (is_flagged=True)` | ✓ |
| Cost Per Packet | `₹31.54` (`₹5,930 / 188`) | `₹31.54` | ✓ |
| Retailer A Invoice Total | `₹7,875.00` (CGST+SGST) | `₹7,875.00` (`187.50 + 187.50`) | ✓ |
| Retailer A Payment & Balance | Paid `₹4,000` / AR `₹3,875` | `PARTIALLY_PAID`, `₹3,875.00` | ✓ |
| Distributor B Stock Check | Shortage `32 pkts` | `requested=120, avail=88, shortage=32` | ✓ |

---

## 18. Optional Stretch Goals (Future Roadmap)
- Offline salesman mobile sync, FEFO batch/expiry picking, Tally XML accounting export, live GSTN e-Invoice / e-Way Bill API integration, and regional Tamil UI localization.
