from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.database import Base, get_db  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.middleware.rate_limit import rate_limiter  # noqa: E402
from app.models.user import AccountStatus, User, UserRole  # noqa: E402


@pytest.fixture()
def phase4_client(tmp_path: Path):
    rate_limiter.clear()
    db_file = tmp_path / "test_phase4.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        admin = User(
            full_name="Chief Admin",
            email="admin@ecosort.ai",
            phone="+15550001000",
            password_hash=hash_password("AdminPass@123"),
            role=UserRole.admin,
            account_status=AccountStatus.active,
        )
        db.add(admin)
        db.commit()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()
    rate_limiter.clear()
    engine.dispose()


def _login(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_analytics_reports_settings_and_security(phase4_client: TestClient):
    admin_headers = _login(phase4_client, "admin@ecosort.ai", "AdminPass@123")

    # Security headers check
    health = phase4_client.get("/api/v1/health")
    assert health.headers.get("x-content-type-options") == "nosniff"
    assert health.headers.get("x-frame-options") == "DENY"

    # Citizen registers & submits a complaint
    reg = phase4_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Neha Kapoor",
            "email": "neha@example.com",
            "phone": "+15553334444",
            "password": "CitizenPass@123",
            "role": "citizen",
        },
    )
    assert reg.status_code == 201
    citizen_headers = _login(phase4_client, "neha@example.com", "CitizenPass@123")

    comp = phase4_client.post(
        "/api/v1/complaints",
        headers=citizen_headers,
        data={
            "title": "Plastic pile near bus stop",
            "description": "Accumulated plastic bottles and bags.",
            "category": "Plastic Waste",
            "priority": "medium",
            "address": "10 Main Road",
            "city": "Metro City",
            "ward": "Ward 3",
        },
    )
    assert comp.status_code == 201

    # Citizen cannot access admin analytics, reports, or admin settings
    assert phase4_client.get("/api/v1/admin/analytics", headers=citizen_headers).status_code == 403
    assert phase4_client.get("/api/v1/admin/reports", headers=citizen_headers).status_code == 403
    assert phase4_client.get("/api/v1/admin/settings", headers=citizen_headers).status_code == 403

    # Admin analytics
    analytics = phase4_client.get("/api/v1/admin/analytics", headers=admin_headers)
    assert analytics.status_code == 200
    body = analytics.json()
    assert body["kpis"]["total_complaints"] == 1
    assert len(body["insights"]) >= 1

    # Admin reports & CSV export
    rep = phase4_client.get(
        "/api/v1/admin/reports?report_type=ward", headers=admin_headers
    )
    assert rep.status_code == 200
    assert rep.json()["summary"]["total_records"] == 1

    csv_res = phase4_client.get(
        "/api/v1/admin/reports/export?report_type=monthly", headers=admin_headers
    )
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Plastic pile near bus stop" in csv_res.text

    # Notification delete
    notes = phase4_client.get("/api/v1/notifications", headers=admin_headers)
    assert notes.status_code == 200
    if notes.json()["items"]:
        nid = notes.json()["items"][0]["id"]
        del_res = phase4_client.delete(
            f"/api/v1/notifications/{nid}", headers=admin_headers
        )
        assert del_res.status_code == 200

    # Profile update & password change (requires valid current password)
    prof = phase4_client.patch(
        "/api/v1/profile",
        headers=citizen_headers,
        json={"full_name": "Neha K.", "phone": "+15559998888"},
    )
    assert prof.status_code == 200
    assert prof.json()["full_name"] == "Neha K."

    bad_pw = phase4_client.post(
        "/api/v1/profile/change-password",
        headers=citizen_headers,
        json={"current_password": "WrongPassword@1", "new_password": "NewStrong@456"},
    )
    assert bad_pw.status_code == 400

    ok_pw = phase4_client.post(
        "/api/v1/profile/change-password",
        headers=citizen_headers,
        json={"current_password": "CitizenPass@123", "new_password": "NewStrong@456"},
    )
    assert ok_pw.status_code == 200
    _login(phase4_client, "neha@example.com", "NewStrong@456")

    # Admin system settings
    sys_upd = phase4_client.patch(
        "/api/v1/admin/settings",
        headers=admin_headers,
        json={"organization_name": "GreenMetro Waste Authority", "overdue_threshold_hours": 24},
    )
    assert sys_upd.status_code == 200
    assert sys_upd.json()["organization_name"] == "GreenMetro Waste Authority"
