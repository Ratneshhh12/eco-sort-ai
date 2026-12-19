import os
from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.database import Base, get_db  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import AccountStatus, User, UserRole  # noqa: E402


@pytest.fixture()
def client_and_session(tmp_path: Path):
    db_file = tmp_path / "test_ecosort.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal
    app.dependency_overrides.clear()
    engine.dispose()


def _register_citizen(client: TestClient, email: str = "citizen@example.com"):
    return client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav Sharma",
            "email": email,
            "phone": "+15551234567",
            "password": "StrongPassword@123",
            "role": "citizen",
        },
    )


def test_health_endpoint(client_and_session):
    client, _ = client_and_session
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["database"] == "connected"


def test_citizen_registration_and_password_hashing(client_and_session):
    client, SessionLocal = client_and_session
    res = _register_citizen(client)
    assert res.status_code == 201
    data = res.json()
    assert data["requires_approval"] is False
    assert data["user"]["role"] == "citizen"
    assert data["user"]["account_status"] == "active"

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == "citizen@example.com"))
        assert user is not None
        assert user.password_hash != "StrongPassword@123"
        assert user.password_hash.startswith("$argon2")


def test_validation_and_duplicate_registration(client_and_session):
    client, _ = client_and_session

    # Invalid email
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "not-an-email",
            "phone": "+15551234567",
            "password": "StrongPassword@123",
            "role": "citizen",
        },
    )
    assert res.status_code == 422

    # Weak password
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "weak@example.com",
            "phone": "+15551234567",
            "password": "weak",
            "role": "citizen",
        },
    )
    assert res.status_code == 422

    # Duplicate email
    assert _register_citizen(client, "dup@example.com").status_code == 201
    dup_res = _register_citizen(client, "dup@example.com")
    assert dup_res.status_code == 409


def test_public_admin_registration_blocked(client_and_session):
    client, _ = client_and_session
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Sneaky User",
            "email": "sneaky@example.com",
            "phone": "+15551234567",
            "password": "StrongPassword@123",
            "role": "admin",
        },
    )
    assert res.status_code == 403


def test_login_logout_me_and_rbac(client_and_session):
    client, SessionLocal = client_and_session
    assert _register_citizen(client).status_code == 201

    # Invalid password
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "citizen@example.com", "password": "WrongPassword@1"},
    )
    assert bad_login.status_code == 401

    # Valid login
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "citizen@example.com", "password": "StrongPassword@123"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Unauthenticated /me
    assert client.get("/api/v1/auth/me").status_code == 401

    # Authenticated /me
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "citizen@example.com"

    # Citizen RBAC
    assert client.get("/api/v1/citizen/overview", headers=headers).status_code == 200
    assert client.get("/api/v1/admin/overview", headers=headers).status_code == 403
    assert client.get("/api/v1/staff/overview", headers=headers).status_code == 403

    # Logout
    assert client.post("/api/v1/auth/logout", headers=headers).status_code == 200

    # Staff pending approval & admin approval flow
    staff_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Nair",
            "email": "staff@example.com",
            "phone": "+15559876543",
            "password": "StrongPassword@123",
            "role": "staff",
        },
    )
    assert staff_reg.status_code == 201
    assert staff_reg.json()["requires_approval"] is True
    staff_id = staff_reg.json()["user"]["id"]

    # Staff cannot login before approval
    staff_login_early = client.post(
        "/api/v1/auth/login",
        json={"email": "staff@example.com", "password": "StrongPassword@123"},
    )
    assert staff_login_early.status_code == 403

    # Seed an admin directly in DB (simulating environment-configured admin)
    with SessionLocal() as db:
        admin = User(
            full_name="Chief Admin",
            email="admin@ecosort.ai",
            phone="+15550001111",
            password_hash=hash_password("AdminPass@123"),
            role=UserRole.admin,
            account_status=AccountStatus.active,
        )
        db.add(admin)
        db.commit()

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@ecosort.ai", "password": "AdminPass@123"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    assert client.get("/api/v1/admin/overview", headers=admin_headers).status_code == 200

    # Admin approves staff
    approve_res = client.patch(
        f"/api/v1/admin/users/{staff_id}/status",
        json={"account_status": "active"},
        headers=admin_headers,
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["account_status"] == "active"

    # Now staff can login and access staff overview, but not admin overview
    staff_login = client.post(
        "/api/v1/auth/login",
        json={"email": "staff@example.com", "password": "StrongPassword@123"},
    )
    assert staff_login.status_code == 200
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}
    assert client.get("/api/v1/staff/overview", headers=staff_headers).status_code == 200
    assert client.get("/api/v1/admin/overview", headers=staff_headers).status_code == 403


def test_dev_password_reset_flow(client_and_session):
    client, _ = client_and_session
    assert _register_citizen(client, "reset@example.com").status_code == 201

    forgot = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "reset@example.com"},
    )
    assert forgot.status_code == 200
    body = forgot.json()
    assert body["email_configured"] is False
    assert body["dev_reset_token"] is not None

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": body["dev_reset_token"],
            "new_password": "NewStrongPassword@456",
        },
    )
    assert reset.status_code == 200

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "NewStrongPassword@456"},
    )
    assert login.status_code == 200
