from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import RoleChecker
from app.models.user import User
from app.schemas.audit_log import AuditLogResponse
from app.services import audit_service

router = APIRouter()

audit_readers = RoleChecker(["ADMIN", "AUDITOR", "OWNER", "ACCOUNTANT"])


@router.get("/")
@router.get("", include_in_schema=False)
async def list_audit_logs(
    entity_type: str | None = Query(default=None),
    action: str | None = Query(default=None),
    user_id: str | None = Query(default=None),
    entity_id: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(audit_readers),
):
    skip = (page - 1) * page_size
    items, total = audit_service.get_audit_logs(
        db,
        entity_type=entity_type,
        action=action,
        user_id=user_id,
        entity_id=entity_id,
        date_from=date_from,
        date_to=date_to,
        skip=skip,
        limit=page_size,
    )
    serialized = [
        AuditLogResponse(
            id=log.id,
            user_id=log.user_id,
            user_name=log.user.name if log.user else None,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            old_values=log.old_values,
            new_values=log.new_values,
            timestamp=log.timestamp,
            ip_address=log.ip_address,
        )
        for log in items
    ]
    return {
        "items": serialized,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/trace/{entity_type}/{entity_id}")
async def get_document_traceability(
    entity_type: str,
    entity_id: str,
    db: Session = Depends(get_db),
    _current_user: User = Depends(audit_readers),
):
    return audit_service.get_document_trace(db, entity_type, entity_id)
