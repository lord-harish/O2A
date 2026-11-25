from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any
from uuid import uuid4

from sqlalchemy.orm import Session, joinedload

from app.models.audit_log import AuditLog
from app.models.bom import BOM
from app.models.credit_note import CreditNote
from app.models.dispatch import Dispatch
from app.models.invoice import Invoice
from app.models.payment import Payment
from app.models.production import ProductionRun
from app.models.sales_order import SalesOrder
from app.models.stock_movement import StockMovement


def log_action(
    db: Session,
    user_id: str | None,
    action: str,
    entity_type: str,
    entity_id: str | None = None,
    old_values: dict[str, Any] | None = None,
    new_values: dict[str, Any] | None = None,
    ip_address: str | None = None,
    commit: bool = True,
) -> AuditLog:
    entry = AuditLog(
        id=str(uuid4()),
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        old_values=old_values,
        new_values=new_values,
        ip_address=ip_address,
    )
    db.add(entry)
    if commit:
        db.commit()
        db.refresh(entry)
    else:
        db.flush()
    return entry


def get_audit_logs(
    db: Session,
    entity_type: str | None = None,
    action: str | None = None,
    user_id: str | None = None,
    entity_id: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    skip: int = 0,
    limit: int = 50,
) -> tuple[list[AuditLog], int]:
    query = db.query(AuditLog).options(joinedload(AuditLog.user))
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type)
    if action:
        query = query.filter(AuditLog.action == action)
    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
    if entity_id:
        query = query.filter(AuditLog.entity_id == entity_id)
    if date_from:
        query = query.filter(
            AuditLog.timestamp >= datetime.combine(date_from, datetime.min.time(), tzinfo=timezone.utc)
        )
    if date_to:
        query = query.filter(
            AuditLog.timestamp <= datetime.combine(date_to, datetime.max.time(), tzinfo=timezone.utc)
        )
    total = query.count()
    items = query.order_by(AuditLog.timestamp.desc()).offset(skip).limit(limit).all()
    return items, total


def get_document_trace(db: Session, entity_type: str, entity_id: str) -> dict:
    """Returns audit traceability chain for major financial & manufacturing documents."""
    etype = entity_type.upper()
    chain: list[dict] = []

    if etype == "INVOICE":
        inv = db.query(Invoice).filter(Invoice.id == entity_id).first()
        if inv:
            if inv.sales_order_id:
                so = db.query(SalesOrder).filter(SalesOrder.id == inv.sales_order_id).first()
                if so:
                    chain.append({"step": "Sales Order", "entity_type": "SALES_ORDER", "id": so.id, "reference": so.order_number, "status": so.status})
            chain.append({"step": "GST Invoice", "entity_type": "INVOICE", "id": inv.id, "reference": inv.invoice_number, "status": inv.status})
            for d in db.query(Dispatch).filter(Dispatch.invoice_id == inv.id).all():
                chain.append({"step": "Dispatch", "entity_type": "DISPATCH", "id": d.id, "reference": d.dispatch_number, "status": d.status})
                for m in db.query(StockMovement).filter(StockMovement.source_type == "DISPATCH", StockMovement.source_id == d.id).all():
                    chain.append({"step": "FG Stock Movement", "entity_type": "STOCK_MOVEMENT", "id": m.id, "reference": f"{m.movement_type} ({m.quantity} {m.unit})", "status": "LEDGER"})
            for cn in db.query(CreditNote).filter(CreditNote.invoice_id == inv.id).all():
                chain.append({"step": "Credit Note", "entity_type": "CREDIT_NOTE", "id": cn.id, "reference": cn.credit_note_number, "status": cn.status})

    elif etype in ("PRODUCTION_RUN", "PRODUCTION"):
        run = db.query(ProductionRun).filter(ProductionRun.id == entity_id).first()
        if run:
            bom = db.query(BOM).filter(BOM.id == run.bom_id).first()
            if bom:
                chain.append({"step": "BOM Version", "entity_type": "BOM", "id": bom.id, "reference": f"{bom.bom_code} v{bom.version}", "status": "ACTIVE" if bom.is_active else "INACTIVE"})
            chain.append({"step": "Production Run", "entity_type": "PRODUCTION_RUN", "id": run.id, "reference": run.production_number, "status": run.status})
            for m in db.query(StockMovement).filter(StockMovement.source_type.in_(["PRODUCTION", "PRODUCTION_RUN"]), StockMovement.source_id == run.id).all():
                chain.append({"step": f"Stock ({m.movement_type})", "entity_type": "STOCK_MOVEMENT", "id": m.id, "reference": f"{m.item_type}: {m.quantity} {m.unit}", "status": "LEDGER"})

    elif etype == "PAYMENT":
        pay = db.query(Payment).filter(Payment.id == entity_id).first()
        if pay:
            chain.append({"step": "Payment Receipt", "entity_type": "PAYMENT", "id": pay.id, "reference": f"{pay.payment_number} (Rs.{pay.amount})", "status": pay.status})
            for alloc in pay.allocations:
                if alloc.invoice:
                    chain.append({"step": "Allocated Invoice", "entity_type": "INVOICE", "id": alloc.invoice.id, "reference": f"{alloc.invoice.invoice_number} (Allocated Rs.{alloc.allocated_amount})", "status": alloc.invoice.status})

    logs, _ = get_audit_logs(db, entity_id=entity_id, limit=30)
    return {
        "entity_type": etype,
        "entity_id": entity_id,
        "chain": chain,
        "audit_events": [
            {
                "id": l.id,
                "action": l.action,
                "user_name": l.user.name if l.user else "System",
                "timestamp": l.timestamp.isoformat(),
                "new_values": l.new_values,
            }
            for l in logs
        ],
    }
