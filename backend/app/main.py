from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routes import (
    admin_ops,
    ai,
    analytics,
    auth,
    complaints,
    dashboards,
    health,
    notifications,
    settings as settings_routes,
    staff_ops,
)
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.services.auth_service import ensure_initial_admin

# Ensure models are imported so SQLAlchemy metadata is populated
import app.models  # noqa: F401

logger = logging.getLogger("ecosort")


def _ensure_sqlite_dev_columns() -> None:
    """Safely add Phase 3 columns to existing SQLite dev DB without losing data."""
    if settings.database_backend != "sqlite-dev-fallback":
        return
    with engine.begin() as conn:
        cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(complaints)")).fetchall()
        }
        if cols and "ward_id" not in cols:
            conn.execute(text("ALTER TABLE complaints ADD COLUMN ward_id VARCHAR(36)"))
        if cols and "admin_notes" not in cols:
            conn.execute(text("ALTER TABLE complaints ADD COLUMN admin_notes TEXT"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.database_backend == "sqlite-dev-fallback":
        logger.warning(
            "Using SQLite development fallback (%s). Configure DATABASE_URL for PostgreSQL.",
            settings.DATABASE_URL,
        )
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_dev_columns()
    db = SessionLocal()
    try:
        ensure_initial_admin(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-Powered Municipal Waste Intelligence & Management Platform (Phase 1 API)",
    lifespan=lifespan,
)

frontend_origins = [
    origin.strip().rstrip("/")
    for origin in settings.FRONTEND_URL.split(",")
    if origin.strip()
]
allowed_origins = [
    *frontend_origins,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(allowed_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_V1_PREFIX = "/api/v1"
app.include_router(health.router, prefix=API_V1_PREFIX)
app.include_router(auth.router, prefix=API_V1_PREFIX)
app.include_router(dashboards.router, prefix=API_V1_PREFIX)
app.include_router(complaints.router, prefix=API_V1_PREFIX)
app.include_router(ai.router, prefix=API_V1_PREFIX)
app.include_router(notifications.router, prefix=API_V1_PREFIX)
app.include_router(admin_ops.router, prefix=API_V1_PREFIX)
app.include_router(staff_ops.router, prefix=API_V1_PREFIX)
app.include_router(analytics.router, prefix=API_V1_PREFIX)
app.include_router(settings_routes.router, prefix=API_V1_PREFIX)


@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.get("/")
def root() -> dict:
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "health": f"{API_V1_PREFIX}/health",
    }
