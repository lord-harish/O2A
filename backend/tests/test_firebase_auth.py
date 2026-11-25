"""Firebase authentication & RBAC authorization tests."""
from unittest.mock import patch
from jose import jwt as jose_jwt


def _make_fake_rs256_token() -> str:
    # Header has alg=RS256 and kid so dependency routes token to Firebase verifier
    return jose_jwt.encode(
        {"sub": "fb-uid-123"},
        "dummy-key",
        algorithm="HS256",
        headers={"alg": "RS256", "kid": "test-kid-1"},
    )


def test_firebase_login_links_existing_user_and_returns_roles(client, admin_user, db_session):
    fake_claims = {
        "uid": "fb-admin-uid-001",
        "sub": "fb-admin-uid-001",
        "email": admin_user.email,
        "email_verified": True,
        "firebase": {"sign_in_provider": "google.com"},
    }
    with patch("app.api.auth.verify_firebase_id_token", return_value=fake_claims):
        res = client.post("/api/auth/firebase", json={"id_token": "mock-firebase-id-token"})

    assert res.status_code == 200
    body = res.json()
    assert body["user"]["email"] == admin_user.email
    assert body["user"]["firebase_uid"] == "fb-admin-uid-001"
    assert "ADMIN" in body["user"]["roles"]


def test_firebase_login_rejects_unprovisioned_user(client):
    fake_claims = {
        "uid": "fb-stranger-001",
        "sub": "fb-stranger-001",
        "email": "stranger@gmail.com",
        "email_verified": True,
    }
    with patch("app.api.auth.verify_firebase_id_token", return_value=fake_claims):
        res = client.post("/api/auth/firebase", json={"id_token": "mock-firebase-id-token"})

    assert res.status_code == 403


def test_firebase_login_rejects_inactive_user(client, inactive_user):
    fake_claims = {
        "uid": "fb-inactive-001",
        "sub": "fb-inactive-001",
        "email": inactive_user.email,
        "email_verified": True,
    }
    with patch("app.api.auth.verify_firebase_id_token", return_value=fake_claims):
        res = client.post("/api/auth/firebase", json={"id_token": "mock-firebase-id-token"})

    assert res.status_code == 403


def test_firebase_login_rejects_invalid_token(client):
    with patch("app.api.auth.verify_firebase_id_token", side_effect=ValueError("Invalid token")):
        res = client.post("/api/auth/firebase", json={"id_token": "bad-token"})

    assert res.status_code == 401


def test_firebase_bearer_token_enforces_rbac(client, salesman_user, admin_user):
    fake_token = _make_fake_rs256_token()

    # Salesman verified via Firebase Bearer token cannot access production resources
    sales_claims = {
        "uid": "fb-sales-uid",
        "sub": "fb-sales-uid",
        "email": salesman_user.email,
    }
    with patch("app.core.dependencies.verify_firebase_id_token", return_value=sales_claims):
        assert (
            client.get(
                "/api/raw-materials",
                headers={"Authorization": f"Bearer {fake_token}"},
            ).status_code
            == 403
        )
        assert (
            client.get(
                "/api/customers",
                headers={"Authorization": f"Bearer {fake_token}"},
            ).status_code
            == 200
        )

    # Admin verified via Firebase Bearer token can access user management
    admin_claims = {
        "uid": "fb-admin-uid",
        "sub": "fb-admin-uid",
        "email": admin_user.email,
    }
    with patch("app.core.dependencies.verify_firebase_id_token", return_value=admin_claims):
        assert (
            client.get(
                "/api/users",
                headers={"Authorization": f"Bearer {fake_token}"},
            ).status_code
            == 200
        )
