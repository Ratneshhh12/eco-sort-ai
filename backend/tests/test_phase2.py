import importlib.util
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
from app.main import app  # noqa: E402


def _make_png_bytes(color: tuple[int, int, int], size: tuple[int, int] = (80, 80), striped: bool = True) -> bytes:
    img = Image.new("RGB", size, color)
    if striped:
        # Add deterministic two-tone contrast so variance survives 64x64 resize
        for x in range(0, size[0] // 2):
            for y in range(0, size[1]):
                img.putpixel((x, y), (max(0, color[0] - 25), max(0, color[1] - 40), color[2]))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_phase2.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(upload_dir))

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
        yield client
    app.dependency_overrides.clear()
    engine.dispose()


def _create_citizen_headers(client: TestClient, email: str) -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Citizen User",
            "email": email,
            "phone": "+15551112222",
            "password": "StrongPassword@123",
            "role": "citizen",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword@123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_citizen_dashboard_complaints_and_ownership_security(test_env: TestClient):
    # Unauthenticated access blocked
    assert test_env.get("/api/v1/citizen/dashboard").status_code == 401
    assert test_env.get("/api/v1/complaints/my").status_code == 401

    headers_a = _create_citizen_headers(test_env, "citizena@example.com")
    headers_b = _create_citizen_headers(test_env, "citizenb@example.com")

    # Initial empty dashboard stats
    dash_empty = test_env.get("/api/v1/citizen/dashboard", headers=headers_a)
    assert dash_empty.status_code == 200
    assert dash_empty.json()["stats"]["total_reports"] == 0
    assert dash_empty.json()["recent_reports"] == []

    # Invalid file upload rejected
    bad_upload = test_env.post(
        "/api/v1/complaints",
        headers=headers_a,
        data={
            "title": "Bad file test",
            "description": "Testing invalid file upload rejection.",
            "category": "Garbage Overflow",
            "priority": "medium",
            "address": "12 Oak Street",
            "city": "Metro City",
            "ward": "Ward 5",
        },
        files={"image": ("notes.txt", b"not an image", "text/plain")},
    )
    assert bad_upload.status_code == 400

    # Valid complaint submission with PNG image
    png_bytes = _make_png_bytes((34, 160, 60))
    create_res = test_env.post(
        "/api/v1/complaints",
        headers=headers_a,
        data={
            "title": "Overflowing bin at Central Park",
            "description": "The municipal bin has been overflowing for two days.",
            "category": "Garbage Overflow",
            "priority": "high",
            "address": "12 Oak Street",
            "city": "Metro City",
            "ward": "Ward 5",
        },
        files={"image": ("waste.png", png_bytes, "image/png")},
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["complaint_number"].startswith("ECO-")
    assert created["status"] == "pending"
    assert created["image_path"] is not None

    # Fetch uploaded image securely
    img_res = test_env.get(f"/api/v1/uploads/{created['image_path']}", headers=headers_a)
    assert img_res.status_code == 200

    # Dashboard stats updated
    dash_after = test_env.get("/api/v1/citizen/dashboard", headers=headers_a)
    assert dash_after.status_code == 200
    assert dash_after.json()["stats"]["total_reports"] == 1
    assert dash_after.json()["stats"]["pending_reports"] == 1
    assert len(dash_after.json()["recent_reports"]) == 1

    # Search & filter
    list_res = test_env.get(
        "/api/v1/complaints/my",
        params={"search": created["complaint_number"], "status": "pending"},
        headers=headers_a,
    )
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    # Complaint detail & history
    detail_res = test_env.get(
        f"/api/v1/complaints/{created['id']}",
        headers=headers_a,
    )
    assert detail_res.status_code == 200
    assert len(detail_res.json()["history"]) == 1
    assert detail_res.json()["history"][0]["new_status"] == "pending"

    # Citizen B cannot access Citizen A's complaint or history
    assert (
        test_env.get(f"/api/v1/complaints/{created['id']}", headers=headers_b).status_code
        == 403
    )
    assert (
        test_env.get(
            f"/api/v1/complaints/{created['id']}/history", headers=headers_b
        ).status_code
        == 403
    )


def test_ai_classification_and_feedback(test_env: TestClient):
    headers_a = _create_citizen_headers(test_env, "aicitizen@example.com")
    headers_b = _create_citizen_headers(test_env, "othercitizen@example.com")

    # Unauthenticated blocked
    assert test_env.post("/api/v1/ai/classify").status_code == 401

    # Invalid image rejected
    bad_ai = test_env.post(
        "/api/v1/ai/classify",
        headers=headers_a,
        files={"image": ("fake.png", b"corrupt-bytes", "image/png")},
    )
    assert bad_ai.status_code == 400

    # Low-variance blank image -> Unknown with low confidence
    blank_png = _make_png_bytes((200, 200, 200), striped=False)
    low_res = test_env.post(
        "/api/v1/ai/classify",
        headers=headers_a,
        files={"image": ("blank.png", blank_png, "image/png")},
    )
    assert low_res.status_code == 200
    low_body = low_res.json()
    assert low_body["predicted_category"] == "Unknown"
    assert low_body["confidence_tier"] == "low"
    assert low_body["is_demo_mode"] is False

    # Valid contrasted image -> real ViT model inference
    organic_png = _make_png_bytes((30, 170, 50), striped=True)
    ok_res = test_env.post(
        "/api/v1/ai/classify",
        headers=headers_a,
        files={"image": ("organic.png", organic_png, "image/png")},
    )
    assert ok_res.status_code == 200
    ok_body = ok_res.json()
    if importlib.util.find_spec("transformers") and importlib.util.find_spec("torch"):
        assert ok_body["is_demo_mode"] is False
        assert ok_body["model_version"].startswith("vit:")
    else:
        assert ok_body["is_demo_mode"] is True
        assert ok_body["model_version"] == "dev-heuristic-v1"
    assert ok_body["handling_instructions"]

    # Submit category correction feedback
    fb_res = test_env.post(
        "/api/v1/ai/feedback",
        headers=headers_a,
        json={
            "classification_id": ok_body["id"],
            "corrected_category": "Plastic",
            "feedback_notes": "Green plastic bottle",
        },
    )
    assert fb_res.status_code == 200
    assert fb_res.json()["user_correction"] == "Plastic"

    # Other citizen cannot modify feedback
    fb_other = test_env.post(
        "/api/v1/ai/feedback",
        headers=headers_b,
        json={
            "classification_id": ok_body["id"],
            "corrected_category": "Metal",
        },
    )
    assert fb_other.status_code == 403
