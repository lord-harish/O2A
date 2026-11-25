"""Authentication and authorization tests."""


def test_login_valid_credentials(client, admin_user):
    res = client.post("/api/auth/login", json={"email": admin_user.email, "password": "password123"})
    assert res.status_code == 200
    body = res.json()
    assert "access_token" in body
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == admin_user.email
    assert "ADMIN" in body["user"]["roles"]


def test_login_invalid_password(client, admin_user):
    res = client.post("/api/auth/login", json={"email": admin_user.email, "password": "wrongpassword"})
    assert res.status_code == 401


def test_login_nonexistent_user(client):
    res = client.post("/api/auth/login", json={"email": "nobody@o2a.com", "password": "password123"})
    assert res.status_code == 401


def test_login_inactive_user(client, inactive_user):
    res = client.post("/api/auth/login", json={"email": inactive_user.email, "password": "password123"})
    assert res.status_code == 403


def test_get_current_user(client, auth_headers, admin_user):
    res = client.get("/api/auth/me", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["email"] == admin_user.email


def test_access_without_token(client):
    res = client.get("/api/auth/me")
    assert res.status_code == 401


def test_admin_can_access_admin_resources(client, auth_headers):
    assert client.get("/api/users", headers=auth_headers).status_code == 200
    assert client.get("/api/suppliers", headers=auth_headers).status_code == 200
    assert client.get("/api/customers", headers=auth_headers).status_code == 200
    assert client.get("/api/audit-logs", headers=auth_headers).status_code == 200


def test_salesman_cannot_access_production_resources(client, salesman_headers):
    assert client.get("/api/raw-materials", headers=salesman_headers).status_code == 403
    assert client.get("/api/packaging-materials", headers=salesman_headers).status_code == 403
    assert client.get("/api/boms", headers=salesman_headers).status_code == 403
    assert client.get("/api/suppliers", headers=salesman_headers).status_code == 403
    assert client.get("/api/users", headers=salesman_headers).status_code == 403
    # Salesman CAN view customers & products
    assert client.get("/api/customers", headers=salesman_headers).status_code == 200
    assert client.get("/api/products", headers=salesman_headers).status_code == 200


def test_production_cannot_access_user_management(client, production_headers):
    assert client.get("/api/users", headers=production_headers).status_code == 403
    # Production CAN access raw materials, packaging materials, BOMs, products
    assert client.get("/api/raw-materials", headers=production_headers).status_code == 200
    assert client.get("/api/packaging-materials", headers=production_headers).status_code == 200
    assert client.get("/api/boms", headers=production_headers).status_code == 200
    assert client.get("/api/products", headers=production_headers).status_code == 200


def test_local_register_assigns_salesman_role_and_rejects_duplicate(client):
    res = client.post(
        "/api/auth/register",
        json={
            "name": "New Field Rep",
            "email": "newrep@o2a.com",
            "phone": "9876500001",
            "password": "password123",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["email"] == "newrep@o2a.com"
    assert body["user"]["roles"] == ["SALESMAN"]
    assert "access_token" in body

    dup = client.post(
        "/api/auth/register",
        json={
            "name": "Duplicate Rep",
            "email": "newrep@o2a.com",
            "password": "password123",
        },
    )
    assert dup.status_code == 409
