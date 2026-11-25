"""Pytest configuration and shared fixtures for O2A backend tests."""
from __future__ import annotations

import os
import sys
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.core.database import Base, get_db
from app.core.security import get_password_hash
from app.main import app
from app.models.user import Role, User, UserRole

SQLALCHEMY_DATABASE_URL = "sqlite://"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(engine, "connect")
def _set_sqlite_pragma(dbapi_connection, _connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _create_user_with_role(db_session, name: str, email: str, role_name: str, is_active: bool = True) -> User:
    role = db_session.query(Role).filter_by(name=role_name).first()
    if not role:
        role = Role(id=str(uuid4()), name=role_name, description=role_name)
        db_session.add(role)
        db_session.flush()

    user = User(
        id=str(uuid4()),
        name=name,
        email=email,
        phone="9876543210",
        password_hash=get_password_hash("password123"),
        is_active=is_active,
    )
    db_session.add(user)
    db_session.flush()
    db_session.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=role.id))
    db_session.commit()
    return user


@pytest.fixture
def admin_user(db_session):
    return _create_user_with_role(db_session, "Test Admin", "testadmin@o2a.com", "ADMIN", True)


@pytest.fixture
def salesman_user(db_session):
    return _create_user_with_role(db_session, "Test Salesman", "testsales@o2a.com", "SALESMAN", True)


@pytest.fixture
def production_user(db_session):
    return _create_user_with_role(db_session, "Test Production", "testprod@o2a.com", "PRODUCTION", True)


@pytest.fixture
def inactive_user(db_session):
    return _create_user_with_role(db_session, "Inactive User", "inactive@o2a.com", "SALESMAN", False)


@pytest.fixture
def admin_token(client, admin_user):
    res = client.post("/api/auth/login", json={"email": admin_user.email, "password": "password123"})
    return res.json()["access_token"]


@pytest.fixture
def salesman_token(client, salesman_user):
    res = client.post("/api/auth/login", json={"email": salesman_user.email, "password": "password123"})
    return res.json()["access_token"]


@pytest.fixture
def production_token(client, production_user):
    res = client.post("/api/auth/login", json={"email": production_user.email, "password": "password123"})
    return res.json()["access_token"]


@pytest.fixture
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def salesman_headers(salesman_token):
    return {"Authorization": f"Bearer {salesman_token}"}


@pytest.fixture
def accountant_user(db_session):
    return _create_user_with_role(db_session, "Test Accountant", "testacc@o2a.com", "ACCOUNTANT", True)


@pytest.fixture
def accountant_token(client, accountant_user):
    res = client.post("/api/auth/login", json={"email": accountant_user.email, "password": "password123"})
    return res.json()["access_token"]


@pytest.fixture
def accountant_headers(accountant_token):
    return {"Authorization": f"Bearer {accountant_token}"}


@pytest.fixture
def production_headers(production_token):
    return {"Authorization": f"Bearer {production_token}"}
