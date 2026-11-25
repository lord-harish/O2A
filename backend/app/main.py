from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.audit_logs import router as audit_logs_router
from app.api.auth import router as auth_router
from app.api.boms import router as boms_router
from app.api.credit_notes import router as credit_notes_router
from app.api.customers import router as customers_router
from app.api.dashboard import router as dashboard_router
from app.api.dispatches import router as dispatches_router
from app.api.inventory import router as inventory_router
from app.api.invoices import router as invoices_router
from app.api.orders import router as orders_router
from app.api.packaging_materials import router as packaging_materials_router
from app.api.payments import router as payments_router
from app.api.production_runs import router as production_runs_router
from app.api.products import router as products_router
from app.api.purchases import router as purchases_router
from app.api.raw_materials import router as raw_materials_router
from app.api.receivables import router as receivables_router
from app.api.reconciliation import router as reconciliation_router
from app.api.reports import router as reports_router
from app.api.settings import router as settings_router
from app.api.stock import router as stock_router
from app.api.suppliers import router as suppliers_router
from app.api.users import router as users_router
from app.core.config import settings
from app.core.database import engine
from app.models import Base


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Integrated Business Management System — From Order to Audit",
    version=settings.VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal error occurred"},
    )


app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(users_router, prefix="/api/users", tags=["Users"])
app.include_router(customers_router, prefix="/api/customers", tags=["Customers"])
app.include_router(products_router, prefix="/api/products", tags=["Products"])
app.include_router(raw_materials_router, prefix="/api/raw-materials", tags=["Raw Materials"])
app.include_router(packaging_materials_router, prefix="/api/packaging-materials", tags=["Packaging Materials"])
app.include_router(suppliers_router, prefix="/api/suppliers", tags=["Suppliers"])
app.include_router(boms_router, prefix="/api/boms", tags=["BOM"])
app.include_router(dashboard_router, prefix="/api/dashboard", tags=["Dashboard"])
app.include_router(audit_logs_router, prefix="/api/audit-logs", tags=["Audit Logs"])
app.include_router(orders_router, prefix="/api/orders", tags=["Sales Orders"])
app.include_router(invoices_router, prefix="/api/invoices", tags=["Invoices"])
app.include_router(dispatches_router, prefix="/api/dispatches", tags=["Dispatches"])
app.include_router(stock_router, prefix="/api/stock", tags=["Stock Ledger"])
app.include_router(settings_router, prefix="/api/settings", tags=["Settings"])
app.include_router(purchases_router, prefix="/api/purchases", tags=["Purchases"])
app.include_router(production_runs_router, prefix="/api/production-runs", tags=["Production Runs"])
app.include_router(inventory_router, prefix="/api/inventory", tags=["Inventory Ledger"])
app.include_router(reports_router, prefix="/api/reports", tags=["Reports"])
app.include_router(payments_router, prefix="/api/payments", tags=["Payments"])
app.include_router(receivables_router, prefix="/api/receivables", tags=["Receivables"])
app.include_router(credit_notes_router, prefix="/api/credit-notes", tags=["Credit Notes"])
app.include_router(reconciliation_router, prefix="/api/reconciliation", tags=["Reconciliation"])


@app.get("/")
async def root():
    return {
        "message": "O2A API — Order to Audit",
        "version": settings.VERSION,
    }


@app.get("/api/health")
async def health_check():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
