from io import BytesIO
from pathlib import Path
import sys

from fastapi.testclient import TestClient
from PIL import Image
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from app.core.database import Base, get_db  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import AccountStatus, User, UserRole  # noqa: E402


def _make_png() -> bytes:
    img = Image.new("RGB", (60, 60), (40, 140, 80))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def ops_env(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_phase3.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(upload_dir))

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
    engine.dispose()


def _login(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_full_municipal_operations_and_security(ops_env: TestClient):
    admin_headers = _login(ops_env, "admin@ecosort.ai", "AdminPass@123")

    # 1. Create Ward
    ward_res = ops_env.post(
        "/api/v1/admin/wards",
        headers=admin_headers,
        json={
            "ward_number": "Ward 14",
            "name": "Green Park",
            "city": "Metro City",
            "description": "Central market ward",
        },
    )
    assert ward_res.status_code == 201
    ward_id = ward_res.json()["id"]

    # 2. Admin creates two Staff accounts (one active, one later deactivated)
    staff_a_res = ops_env.post(
        "/api/v1/admin/staff",
        headers=admin_headers,
        json={
            "full_name": "Priya Nair",
            "email": "priya.staff@ecosort.ai",
            "phone": "+15551110001",
            "password": "StaffPass@123",
            "ward_id": ward_id,
        },
    )
    assert staff_a_res.status_code == 201
    staff_a_id = staff_a_res.json()["user_id"]

    staff_b_res = ops_env.post(
        "/api/v1/admin/staff",
        headers=admin_headers,
        json={
            "full_name": "Inactive Worker",
            "email": "inactive.staff@ecosort.ai",
            "phone": "+15551110002",
            "password": "StaffPass@123",
        },
    )
    assert staff_b_res.status_code == 201
    staff_b_id = staff_b_res.json()["user_id"]
    ops_env.patch(
        f"/api/v1/admin/staff/{staff_b_id}",
        headers=admin_headers,
        json={"account_status": "inactive"},
    )

    staff_a_headers = _login(ops_env, "priya.staff@ecosort.ai", "StaffPass@123")

    # 3. Citizen registers & submits complaint (without coords initially)
    reg = ops_env.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rohan Verma",
            "email": "rohan@example.com",
            "phone": "+15552223333",
            "password": "CitizenPass@123",
            "role": "citizen",
        },
    )
    assert reg.status_code == 201
    citizen_headers = _login(ops_env, "rohan@example.com", "CitizenPass@123")

    comp_res = ops_env.post(
        "/api/v1/complaints",
        headers=citizen_headers,
        data={
            "title": "Overflowing waste near Gate 2",
            "description": "Large pile of mixed waste blocking sidewalk.",
            "category": "Garbage Overflow",
            "priority": "high",
            "address": "22 Market Road",
            "city": "Metro City",
            "ward": "Ward 14",
        },
    )
    assert comp_res.status_code == 201
    complaint_id = comp_res.json()["id"]

    # Security checks
    assert ops_env.get("/api/v1/admin/dashboard", headers=citizen_headers).status_code == 403
    assert ops_env.get("/api/v1/admin/staff", headers=staff_a_headers).status_code == 403
    assert (
        ops_env.post(
            f"/api/v1/admin/complaints/{complaint_id}/verify-resolution",
            headers=staff_a_headers,
            json={"decision": "approve"},
        ).status_code
        == 403
    )

    # Invalid status transition (pending -> resolved directly) blocked
    bad_transition = ops_env.post(
        f"/api/v1/admin/complaints/{complaint_id}/review",
        headers=admin_headers,
        json={"status": "resolved"},
    )
    assert bad_transition.status_code == 400

    # Assigning inactive staff blocked
    bad_assign = ops_env.post(
        "/api/v1/admin/assignments",
        headers=admin_headers,
        json={"complaint_id": complaint_id, "staff_id": staff_b_id},
    )
    assert bad_assign.status_code == 400

    # 4. Admin assigns Staff A
    assign_res = ops_env.post(
        "/api/v1/admin/assignments",
        headers=admin_headers,
        json={
            "complaint_id": complaint_id,
            "staff_id": staff_a_id,
            "instructions": "Clear bin and sweep surrounding area.",
        },
    )
    assert assign_res.status_code == 201
    assignment_id = assign_res.json()["assignment"]["id"]

    # Staff A receives notification
    staff_notes = ops_env.get("/api/v1/notifications", headers=staff_a_headers)
    assert staff_notes.status_code == 200
    assert staff_notes.json()["unread_count"] >= 1

    # 5. Staff A accepts -> starts -> submits resolution with completion photo
    assert (
        ops_env.post(
            f"/api/v1/staff/tasks/{complaint_id}/accept", headers=staff_a_headers
        ).status_code
        == 200
    )
    assert (
        ops_env.post(
            f"/api/v1/staff/tasks/{complaint_id}/start", headers=staff_a_headers
        ).status_code
        == 200
    )

    res_submit = ops_env.post(
        f"/api/v1/staff/tasks/{complaint_id}/resolution",
        headers=staff_a_headers,
        data={"notes": "Waste cleared and transported to MRF."},
        files={"image": ("after.png", _make_png(), "image/png")},
    )
    assert res_submit.status_code == 200
    assert res_submit.json()["status"] == "resolution_submitted"

    # 6. Admin rejects resolution first -> returns to in_progress
    reject_res = ops_env.post(
        f"/api/v1/admin/complaints/{complaint_id}/verify-resolution",
        headers=admin_headers,
        json={"decision": "reject", "reason": "Sidewalk still needs sweeping."},
    )
    assert reject_res.status_code == 200
    assert reject_res.json()["status"] == "in_progress"

    # 7. Staff A resubmits -> Admin approves -> resolved
    resubmit = ops_env.post(
        f"/api/v1/staff/tasks/{complaint_id}/resolution",
        headers=staff_a_headers,
        data={"notes": "Swept sidewalk and disinfected bin area."},
        files={"image": ("after2.png", _make_png(), "image/png")},
    )
    assert resubmit.status_code == 200

    approve_res = ops_env.post(
        f"/api/v1/admin/complaints/{complaint_id}/verify-resolution",
        headers=admin_headers,
        json={"decision": "approve", "reason": "Verified clean."},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "resolved"

    # 8. Admin dashboard & map checks
    dash = ops_env.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert dash.status_code == 200
    assert dash.json()["metrics"]["total_complaints"] == 1
    assert dash.json()["metrics"]["resolved_complaints"] == 1
    assert dash.json()["metrics"]["resolution_rate"] == 100.0

    map_before = ops_env.get("/api/v1/admin/map/complaints", headers=admin_headers)
    assert map_before.status_code == 200
    assert len(map_before.json()["missing_coordinates"]) == 1

    coord_update = ops_env.patch(
        f"/api/v1/admin/complaints/{complaint_id}/location?latitude=12.9716&longitude=77.5946",
        headers=admin_headers,
    )
    assert coord_update.status_code == 200

    map_after = ops_env.get("/api/v1/admin/map/complaints", headers=admin_headers)
    assert len(map_after.json()["mappable"]) == 1

    # Assignment history exists
    hist = ops_env.get(
        f"/api/v1/admin/assignments/{assignment_id}/history", headers=admin_headers
    )
    assert hist.status_code == 200
    assert len(hist.json()) >= 1
