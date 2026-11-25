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

## 15. Phase 1 & Phase 2 Features

### Phase 1 (Foundation & Master Data)
- Secure Firebase Authentication + local JWT fallback + bcrypt password hashing + login/logout audit events
- Role-based route guards (backend `RoleChecker` + frontend `ProtectedRoute` + 403 Access Denied view)
- Role-aware Dashboard displaying live master-data & sales counts and system health status
- User management foundation (Admin only)
- Customer Master (search, type/status filters, GSTIN validation, activate/deactivate, customer sales summary)
- Product Master (pack size, decimal-safe pricing, effective-dated `product_prices` history, GST rate & HSN)
- Raw Material Master & Packaging Material Master (separated inventory masters, unit validation, reorder levels)
- Supplier Master
- Versioned BOM Master (raw + packaging items, version cloning with automatic superseding of prior active version)
- Read-only Audit Log viewer

### Phase 2 (Sales → Order → Approval → GST Invoice → Dispatch)
- Mobile-first Salesman quick order entry (Customer selection → Product quantity stepper → Server-calculated Review → Submit)
- Controlled order lifecycle (`DRAFT` → `SUBMITTED` → `UNDER_REVIEW` → `APPROVED` / `REJECTED` → `INVOICED` → `PARTIALLY_DISPATCHED` / `DISPATCHED`)
- Configurable Company & GST Settings (place-of-supply intra-state CGST+SGST vs inter-state IGST via `TaxService`)
- Ledger-based Finished Goods Stock (`stock_movements`) with reservation checks to prevent over-commitment and negative stock
- Sequential financial-year GST Invoices (`INV/2026-27/000001`), ReportLab PDF download, secure tokenized sharing link, and controlled cancellation
- Atomic Dispatch posting that writes negative `DISPATCH` stock movements and updates order status

---

## 16. Planned Phase 3 / 4 Features

The following modules are marked **Soon** in the navigation shell and are **not** implemented yet:

- **Phase 3 (Production & Inventory):** Purchase orders, raw/packaging stock movement ledger, production runs, actual consumption, yield/wastage/variance tracking, batch costing
- **Phase 4 (Reports & Audit):** Receivables/payments/ageing, monthly audit reports, owner analytics, Tally export, e-Invoice, e-Way Bill, offline salesman order synchronization
