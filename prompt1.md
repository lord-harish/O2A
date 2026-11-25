# O2A — Order to Audit
## Phase 1: Foundation, Authentication, Roles & Master Data

You are building **O2A (Order to Audit)**, an integrated business management system for a small packaged-food manufacturing company.

This is **Phase 1 of 4**.

The goal of Phase 1 is to create a solid, production-ready foundation for the application. Do NOT implement the complete sales, production, costing, GST, payment, or audit-report workflows yet. Those will be implemented in later phases.

---

# 1. PROJECT OBJECTIVE

Build the initial O2A application with:

- Authentication
- Role-based access control
- Responsive application shell
- Dashboard foundation
- User management foundation
- Customer master
- Product master
- Raw-material master
- Packaging-material master
- BOM master
- Supplier master
- Database structure for future inventory, sales, production and accounting modules
- Proper validation
- Audit-ready database design
- Seed/demo data
- Clean project architecture

The application must be designed so that Phase 2, Phase 3 and Phase 4 can extend the same architecture without major refactoring.

---

# 2. IMPORTANT BUSINESS CONTEXT

O2A connects two major business flows:

Sales:

Salesman Order
→ Admin Verification
→ GST Invoice
→ Dispatch
→ Finished Goods Stock Reduction
→ Receivable / Payment

Production:

Purchase
→ Raw Material Stock
→ BOM
→ Production Run
→ Finished Goods
→ Production Variance
→ Costing

Both eventually feed monthly reports and audit information.

Phase 1 should therefore establish the master-data and database foundation required for these workflows.

Do not simplify the system into a basic CRUD-only application.

---

# 3. RECOMMENDED TECH STACK

Use the following stack unless there is a strong technical reason to change it:

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- TanStack Query
- React Hook Form
- Zod
- Lucide icons

## Backend

- Python
- FastAPI
- Pydantic
- SQLAlchemy
- Alembic

## Database

- PostgreSQL

## Authentication

Implement secure authentication with:

- Email/username
- Password
- Hashed passwords
- Session/JWT-based authentication
- Role-based authorization

Do NOT store plaintext passwords.

## Development

Use:

- `.env`
- `.env.example`
- Docker Compose for PostgreSQL and local development
- clear README
- database migrations
- seed script

Keep frontend and backend logically separated.

---

# 4. PROJECT STRUCTURE

Use a clean structure similar to:

```text
o2a/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   └── router/
│   │
│   └── ...
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   └── main.py
│   │
│   ├── migrations/
│   └── ...
│
├── docker-compose.yml
├── .env.example
├── README.md
└── seed/
```

Keep business logic out of UI components.

---

# 5. BRANDING

Application name:

**O2A**

Full name:

**Order to Audit**

Primary tagline:

**From Order to Audit**

Use a professional B2B manufacturing-software visual style.

Design requirements:

- clean
- modern
- professional
- easy to use
- desktop-first for admin/production
- mobile-first for salesman
- responsive
- accessible
- minimal unnecessary decoration

Do not make the UI look like a generic student CRUD project.

Use a consistent design system:

- cards
- tables
- forms
- badges
- alerts
- modals
- confirmation dialogs
- empty states
- loading states
- error states

---

# 6. APPLICATION SHELL

Create the main authenticated application layout.

Desktop:

```text
┌─────────────────────────────────────────────┐
│ O2A                         User   Logout    │
├──────────────┬──────────────────────────────┤
│ Dashboard    │                              │
│ Orders       │        Main Content          │
│ Production   │                              │
│ Inventory    │                              │
│ Customers    │                              │
│ Products     │                              │
│ BOM          │                              │
│ Suppliers    │                              │
│ Reports      │                              │
│ Settings     │                              │
└──────────────┴──────────────────────────────┘
```

For Phase 1, only activate the modules that are actually implemented.

Future modules can appear as disabled/coming-soon items if useful.

Do not create fake pages that pretend functionality exists.

---

# 7. USER ROLES

Create these roles:

## SALESMAN

Permissions:

- View assigned customers
- View products
- Create sales orders
- View own orders
- View own sales history

Do not give access to:

- production
- raw-material inventory
- supplier management
- financial reports
- user administration

## ADMIN

Permissions:

- Customers
- Products
- Raw materials
- Packaging materials
- Suppliers
- BOM
- Sales orders
- invoices
- dispatch
- payments
- reports

Phase 1 should only expose the master-data functionality currently implemented.

## PRODUCTION

Permissions:

- Products
- Raw materials
- Packaging materials
- BOM
- production-related information

Do not allow production users to manage users or financial configuration.

## ACCOUNTANT

Read-only financial/reporting access.

Prepare the role in the database even if its full functionality is implemented later.

## OWNER

High-level read access.

Prepare the role for the future owner dashboard.

## AUDITOR

Read-only access to reports and audit information.

Prepare the role for later phases.

---

# 8. DATABASE DESIGN

Create a relational PostgreSQL database.

Do not store important business relationships as JSON blobs.

Use foreign keys.

Use proper indexes.

Use timestamps.

Use UUIDs or another consistent primary-key strategy.

At minimum create these entities:

```text
users
roles
user_roles

customers

products
product_prices

raw_materials
packaging_materials

suppliers

boms
bom_items

audit_logs
```

Prepare the schema so future entities can reference these cleanly:

```text
purchases
purchase_items

stock_movements

production_runs
production_consumption
production_outputs

sales_orders
sales_order_items

invoices
invoice_items

dispatches

payments
```

Do not implement the full future modules yet, but design the Phase 1 models so they will not need to be redesigned later.

---

# 9. USERS TABLE

Create:

```text
users
-----
id
name
email
phone
password_hash
is_active
created_at
updated_at
last_login_at
```

Create role relationships separately.

Never store plaintext passwords.

Add unique constraints for email.

---

# 10. CUSTOMER MASTER

Create customer management.

Customer types:

```text
RETAILER
DISTRIBUTOR
```

Fields:

```text
id
customer_code
name
type
phone
email
address
city
state
pincode
gstin
is_active
created_at
updated_at
```

Validation:

- customer code unique
- valid customer type
- GSTIN format validation where provided
- phone validation
- required name
- prevent duplicate active customer records where appropriate

Create:

- customer list
- search
- filter
- add customer
- edit customer
- activate/deactivate customer
- customer details

---

# 11. PRODUCT MASTER

Products represent finished goods.

Fields:

```text
id
product_code
name
description
category
pack_size
pack_size_value
pack_size_unit
selling_price
gst_rate
hsn_code
is_active
created_at
updated_at
```

Example:

```text
Product Code:
MUR-200

Name:
Murukku

Pack Size:
200 g

Selling Price:
₹50

GST:
5%

HSN:
appropriate configured value
```

Do not hardcode GST calculations into the product model.

The product should contain the configured tax rate, while tax calculation logic belongs in the appropriate service layer.

Use decimal/integer-paisa-safe financial handling.

Do NOT use JavaScript floating-point arithmetic for money.

---

# 12. PRODUCT PRICING

Create a separate pricing structure because future versions may support:

- standard price
- customer-specific price
- effective dates
- schemes/discounts

At minimum:

```text
product_prices
--------------
id
product_id
price
effective_from
effective_to
is_active
created_at
```

The active price must be deterministically selected.

Do not simply overwrite historical prices.

---

# 13. RAW MATERIAL MASTER

Create raw-material management.

Examples:

```text
Flour
Cooking Oil
Salt and Spice Mix
```

Fields:

```text
id
material_code
name
description
category
base_unit
reorder_level
is_active
created_at
updated_at
```

Supported units must accommodate the problem statement:

```text
kg
g
litre
ml
piece
packet
carton
```

Prefer storing inventory quantities using a consistent base unit internally.

For example:

```text
Flour → gram
Oil → millilitre
```

The UI can display kg/litre where appropriate.

---

# 14. PACKAGING MATERIAL MASTER

Create packaging materials separately from raw food ingredients.

Examples:

```text
200 g pouch
Carton
Label
```

Fields:

```text
id
material_code
name
description
base_unit
reorder_level
is_active
created_at
updated_at
```

This separation is important because production will consume both raw materials and packaging materials.

---

# 15. SUPPLIER MASTER

Create supplier management.

Fields:

```text
id
supplier_code
name
phone
email
address
city
state
pincode
gstin
is_active
created_at
updated_at
```

Prepare this for future purchase transactions.

---

# 16. BOM MASTER

This is one of the most important Phase 1 modules.

A BOM represents the standard recipe for producing a finished product.

Create:

```text
boms
----
id
bom_code
product_id
batch_size
batch_unit
expected_output
output_unit
version
is_active
created_at
updated_at
```

Create BOM items:

```text
bom_items
---------
id
bom_id
material_type
material_id
quantity
unit
created_at
updated_at
```

`material_type` should distinguish:

```text
RAW_MATERIAL
PACKAGING
```

Example:

```text
BOM:
Murukku 200 g

Expected output:
200 packets

Items:

Flour       40 kg
Oil         10 L
Spice       1.2 kg
Pouch       200 pieces
Carton      10 pieces
```

Do not hardcode this example into application logic.

It must be represented as database data.

---

# 17. BOM VERSIONING

Support BOM versions from the beginning.

Example:

```text
Murukku 200g
Version 1
Version 2
```

Only one version should be active for normal production at a given point in time.

Do not delete historical BOMs.

Deactivate or supersede them.

This will allow future production runs to retain the exact BOM version they used.

---

# 18. UNIT SYSTEM

Create a central unit configuration.

At minimum support:

```text
kg
g
L
ml
piece
packet
carton
```

Create conversion logic where conversions are physically meaningful.

Examples:

```text
1 kg = 1000 g
1 L = 1000 ml
```

Do NOT automatically convert unrelated units.

For packaging:

```text
1 carton = 20 packets
```

should be configurable rather than globally hardcoded.

---

# 19. AUDIT LOG FOUNDATION

Create an audit-log system from Phase 1.

Fields:

```text
id
user_id
action
entity_type
entity_id
old_values
new_values
timestamp
ip_address
```

Track important operations such as:

```text
CREATE
UPDATE
ACTIVATE
DEACTIVATE
LOGIN
LOGOUT
```

Do not allow ordinary users to edit audit logs.

This will become important when invoices and production runs are implemented later.

---

# 20. MASTER DATA UI

Each master should have a consistent interface.

Example:

```text
Products

[Search products...] [Filter] [+ Add Product]

--------------------------------------------------
Code      Product      Pack Size   Price   Status
--------------------------------------------------
MUR-200   Murukku      200 g       ₹50     Active
--------------------------------------------------
```

Actions:

```text
View
Edit
Activate / Deactivate
```

Use confirmation dialogs for destructive or status-changing actions.

Prefer deactivation over deletion for business master data.

---

# 21. DASHBOARD FOUNDATION

Create a basic role-aware dashboard.

Do not create fake business metrics.

For Phase 1, show only real information available from the database.

Example:

```text
O2A Dashboard

Products              12
Customers              8
Raw Materials          15
Packaging Materials     6
Active BOMs             4

System Status
✓ Database connected
✓ Authentication active
✓ Role access active
```

Future cards such as:

```text
Today's Orders
Production
Stock Alerts
Outstanding
Cost per Packet
Variance Alerts
```

should be added in later phases when the underlying functionality exists.

---

# 22. AUTHENTICATION UI

Create:

```text
/login
```

Login form:

```text
Email
Password
[Login]
```

After login:

```text
Dashboard
```

Redirect users based on authentication state.

Protect authenticated routes.

Protect role-specific routes.

Example:

```text
/admin/*
/production/*
/salesman/*
```

Unauthorized users should receive a proper 403/Access Denied state rather than seeing the page.

---

# 23. RESPONSIVE DESIGN

The salesman experience will eventually be mobile-first.

Therefore:

Desktop:

- sidebar
- data tables
- detailed forms

Mobile:

- bottom navigation or compact navigation
- cards instead of wide tables
- large touch targets
- simplified forms

Phase 1 does not need the complete salesman order-entry flow.

However, establish responsive components now so Phase 2 can build on them.

---

# 24. VALIDATION

Implement both frontend and backend validation.

Examples:

- required fields
- unique codes
- valid email
- valid phone
- valid GSTIN format when entered
- positive prices
- positive BOM quantities
- valid units
- valid pack sizes
- valid tax rates
- duplicate prevention

Never trust frontend validation alone.

---

# 25. ERROR HANDLING

Implement consistent API error responses.

Frontend should display:

- success toast
- validation errors
- server errors
- network errors
- unauthorized errors
- forbidden errors
- empty states
- loading states

Never expose raw stack traces to users.

---

# 26. SECURITY

Implement basic production-grade security:

- password hashing
- authentication
- authorization
- CORS configuration
- environment variables
- input validation
- SQL injection protection through ORM/query parameterization
- protected API routes
- no secrets in source code

Never commit `.env`.

Create:

```text
.env.example
```

with placeholder values.

---

# 27. SEED DATA

Create a repeatable seed script.

Seed at least:

## Users

```text
admin
salesman
production
accountant
owner
auditor
```

Use clearly documented development credentials.

Do not use real personal credentials.

## Customer

```text
Retailer A
Tamil Nadu
```

```text
Distributor B
Karnataka
```

## Product

```text
Murukku 200 g
Selling price ₹50
GST 5%
```

## Raw materials

```text
Flour
Cooking Oil
Salt and Spice Mix
```

## Packaging

```text
200 g Pouch
Carton
```

## BOM

Create the exact benchmark BOM:

```text
Flour       40 kg
Oil         10 L
Spice       1.2 kg
Pouch       200 pieces
Carton      10 pieces

Expected output:
200 packets
```

The benchmark values come directly from the supplied internship problem statement. 

---

# 28. API DESIGN

Create clean REST APIs.

Examples:

```text
POST   /api/auth/login
GET    /api/auth/me

GET    /api/customers
POST   /api/customers
GET    /api/customers/{id}
PUT    /api/customers/{id}
PATCH  /api/customers/{id}/status

GET    /api/products
POST   /api/products
GET    /api/products/{id}
PUT    /api/products/{id}
PATCH  /api/products/{id}/status

GET    /api/raw-materials
POST   /api/raw-materials
PUT    /api/raw-materials/{id}

GET    /api/packaging-materials
POST   /api/packaging-materials
PUT    /api/packaging-materials/{id}

GET    /api/suppliers
POST   /api/suppliers
PUT    /api/suppliers/{id}

GET    /api/boms
POST   /api/boms
GET    /api/boms/{id}
PUT    /api/boms/{id}
```

Use proper HTTP status codes.

---

# 29. DATABASE MIGRATIONS

Use Alembic.

Do NOT manually modify production database structures.

Create migration files for:

```text
initial schema
users and roles
customers
products
materials
suppliers
BOM
audit logs
```

The database must be reproducible from an empty PostgreSQL instance.

---

# 30. TESTING

Create backend tests for:

### Authentication

```text
valid login
invalid login
inactive user
```

### Authorization

```text
admin can access admin resources
salesman cannot access production resources
production cannot access user management
```

### Product

```text
duplicate product code rejected
negative price rejected
```

### BOM

```text
negative quantity rejected
invalid unit rejected
product required
```

### Basic unit conversion

```text
1 kg = 1000 g
1 L = 1000 ml
```

Do not build only UI tests.

The business logic should have automated tests.

---

# 31. README

Create a proper README containing:

```text
O2A — Order to Audit

1. Project Overview
2. Problem Being Solved
3. Architecture
4. Tech Stack
5. Project Structure
6. Database Design
7. Authentication & Roles
8. Local Setup
9. Environment Variables
10. Database Migration
11. Seed Data
12. Running Frontend
13. Running Backend
14. Test Credentials
15. Phase 1 Features
16. Planned Phase 2/3/4 Features
```

Clearly mark unfinished future functionality instead of pretending it exists.

---

# 32. DESIGN PRINCIPLES

Follow these principles throughout implementation:

1. Database is the source of truth.
2. Business logic belongs in backend services.
3. UI should not contain financial calculations.
4. Do not duplicate business rules in multiple places.
5. Do not hardcode benchmark calculations.
6. Never overwrite historical business records unnecessarily.
7. Prefer status changes over destructive deletion.
8. Keep auditability in mind from the beginning.
9. Use transactions for future stock-affecting operations.
10. Design for extension.

---

# 33. DO NOT IMPLEMENT IN PHASE 1

Do NOT implement the complete:

- Sales order workflow
- GST invoice generation
- Dispatch
- Payment
- Stock ledger transactions
- Purchase transactions
- Production runs
- Production variance
- Costing
- Monthly audit reports
- Owner analytics
- Offline order synchronization
- Tally export
- e-Invoice
- e-Way Bill

These belong to later phases.

You may create database placeholders/interfaces where necessary, but do not build unfinished fake functionality.

---

# 34. PHASE 1 COMPLETION CHECKLIST

Phase 1 is complete only when all of these work:

## Authentication

- [ ] Login works
- [ ] Logout works
- [ ] Passwords are hashed
- [ ] Protected routes work
- [ ] Role authorization works

## Users/Roles

- [ ] Admin
- [ ] Salesman
- [ ] Production
- [ ] Accountant
- [ ] Owner
- [ ] Auditor

## Customers

- [ ] Create
- [ ] Edit
- [ ] Search
- [ ] Filter
- [ ] Activate/deactivate

## Products

- [ ] Create
- [ ] Edit
- [ ] Search
- [ ] Price
- [ ] GST rate
- [ ] HSN
- [ ] Pack size
- [ ] Activate/deactivate

## Materials

- [ ] Raw materials
- [ ] Packaging materials
- [ ] Units
- [ ] Reorder level

## Suppliers

- [ ] Create
- [ ] Edit
- [ ] Search
- [ ] Activate/deactivate

## BOM

- [ ] Create BOM
- [ ] Add raw materials
- [ ] Add packaging
- [ ] Expected output
- [ ] Batch size
- [ ] Versioning
- [ ] Activate/deactivate

## Technical

- [ ] PostgreSQL
- [ ] Alembic migrations
- [ ] Seed script
- [ ] API validation
- [ ] Authentication
- [ ] Authorization
- [ ] Audit log foundation
- [ ] Automated tests
- [ ] Docker setup
- [ ] `.env.example`
- [ ] README

---

# 35. FINAL REQUIREMENT

At the end of Phase 1:

1. Run the complete application.
2. Run database migrations from an empty database.
3. Run the seed script.
4. Login as each role.
5. Verify role restrictions.
6. Create/edit customers.
7. Create/edit products.
8. Create raw materials.
9. Create packaging materials.
10. Create suppliers.
11. Create the Murukku 200 g BOM.
12. Verify the BOM displays all benchmark ingredients correctly.
13. Run automated tests.
14. Fix all critical errors.
15. Ensure there are no console errors.
16. Ensure there are no unhandled API errors.
17. Update README.
18. Make a clean git commit.

Do not move to Phase 2 until Phase 1 is stable.

The implementation must be understandable by a developer who did not write it.

Keep the architecture clean enough that the next phase can implement:

**Salesman Order → Admin Approval → GST Invoice → Dispatch**

without restructuring the entire application.