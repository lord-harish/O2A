from __future__ import annotations

import json
import logging
import os
from typing import Any

import firebase_admin
from firebase_admin import auth as firebase_auth, credentials
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.core.config import BACKEND_DIR, settings

logger = logging.getLogger(__name__)

_firebase_admin_initialized = False
_has_service_account = False
_google_request = google_requests.Request()


def _init_firebase_admin() -> bool:
    """Initialize Firebase Admin SDK when service account credentials are available."""
    global _firebase_admin_initialized, _has_service_account
    if _firebase_admin_initialized:
        return _has_service_account

    _firebase_admin_initialized = True
    try:
        if firebase_admin._apps:
            _has_service_account = True
            return True

        cred = None
        if settings.FIREBASE_SERVICE_ACCOUNT_JSON:
            info = json.loads(settings.FIREBASE_SERVICE_ACCOUNT_JSON)
            cred = credentials.Certificate(info)
        elif settings.FIREBASE_CREDENTIALS_PATH:
            cred_path = settings.FIREBASE_CREDENTIALS_PATH
            if not os.path.isabs(cred_path):
                cred_path = str(BACKEND_DIR / cred_path)
            if os.path.exists(cred_path):
                cred = credentials.Certificate(cred_path)

        if cred is not None:
            firebase_admin.initialize_app(cred, {"projectId": settings.FIREBASE_PROJECT_ID})
            _has_service_account = True
    except Exception as exc:
        logger.warning("Firebase Admin SDK not initialized with service account: %s", exc)
        _has_service_account = False

    return _has_service_account


def is_firebase_admin_configured() -> bool:
    return _init_firebase_admin()


def verify_firebase_id_token(token: str) -> dict[str, Any]:
    """
    Verify a Firebase ID token.
    Uses Firebase Admin SDK when a service account is configured (supporting revocation checks),
    and falls back to Google public certificate verification using FIREBASE_PROJECT_ID.
    """
    if not settings.FIREBASE_PROJECT_ID:
        raise ValueError("FIREBASE_PROJECT_ID is not configured")

    if _init_firebase_admin():
        decoded = firebase_auth.verify_id_token(token, check_revoked=True)
        return decoded

    decoded = google_id_token.verify_firebase_token(
        token,
        _google_request,
        audience=settings.FIREBASE_PROJECT_ID,
    )
    if not decoded or "sub" not in decoded:
        raise ValueError("Invalid Firebase ID token payload")
    if "uid" not in decoded:
        decoded["uid"] = decoded["sub"]
    return decoded


def sync_firebase_custom_claims(firebase_uid: str | None, roles: list[str]) -> None:
    """Push O2A RBAC roles into Firebase custom claims when Admin SDK is configured."""
    if not firebase_uid or not _init_firebase_admin():
        return
    try:
        firebase_auth.set_custom_user_claims(firebase_uid, {"roles": [r.upper() for r in roles]})
    except Exception as exc:
        logger.warning("Failed to sync Firebase custom claims for %s: %s", firebase_uid, exc)


def sync_firebase_user_status(firebase_uid: str | None, is_active: bool) -> None:
    """Enable/disable the Firebase user when Admin SDK is configured."""
    if not firebase_uid or not _init_firebase_admin():
        return
    try:
        firebase_auth.update_user(firebase_uid, disabled=not is_active)
    except Exception as exc:
        logger.warning("Failed to sync Firebase status for %s: %s", firebase_uid, exc)


def create_firebase_user_if_configured(email: str, password: str, display_name: str, roles: list[str]) -> str | None:
    """Optionally provision a matching Firebase Auth user when Admin SDK is configured."""
    if not _init_firebase_admin():
        return None
    try:
        try:
            existing = firebase_auth.get_user_by_email(email)
            uid = existing.uid
        except firebase_auth.UserNotFoundError:
            created = firebase_auth.create_user(
                email=email,
                password=password,
                display_name=display_name,
                email_verified=False,
            )
            uid = created.uid
        firebase_auth.set_custom_user_claims(uid, {"roles": [r.upper() for r in roles]})
        return uid
    except Exception as exc:
        logger.warning("Failed to provision Firebase user for %s: %s", email, exc)
        return None
