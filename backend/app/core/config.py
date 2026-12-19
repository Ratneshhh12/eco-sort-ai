from pathlib import Path
from typing import Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "EcoSort AI"
    APP_VERSION: str = "1.0.0-phase1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Primary database is PostgreSQL; falls back to local SQLite only in development if unset
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'ecosort_dev.db').as_posix()}"

    JWT_SECRET_KEY: str = "dev-only-insecure-key-replace-in-production-min-32-chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    FRONTEND_URL: str = "http://localhost:5173"

    # Secure initial administrator seeding (never hardcoded password)
    INITIAL_ADMIN_NAME: str = "Municipal Chief Admin"
    INITIAL_ADMIN_EMAIL: Optional[str] = None
    INITIAL_ADMIN_PHONE: str = "+15550100001"
    INITIAL_ADMIN_PASSWORD: Optional[str] = None

    SMTP_CONFIGURED: bool = False
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM: str = "noreply@ecosort.ai"
    SMTP_USE_TLS: bool = True

    RATE_LIMIT_ENABLED: bool = True
    DEMO_MODE_ENABLED: bool = False

    # Phase 2: Secure uploads & AI model configuration
    UPLOAD_DIR: str = str(BASE_DIR / "uploads")
    MAX_IMAGE_SIZE_BYTES: int = 10 * 1024 * 1024  # 10 MB
    AI_MODEL_PATH: Optional[str] = None
    AI_HF_MODEL_ID: str = "watersplash/waste-classification"
    AI_ENABLE_DL_MODEL: bool = True

    model_config = SettingsConfigDict(
        env_file=[str(BASE_DIR / ".env"), ".env"],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        if isinstance(v, str):
            if v.startswith("postgres://"):
                return "postgresql+psycopg://" + v[len("postgres://") :]
            if v.startswith("postgresql://"):
                return "postgresql+psycopg://" + v[len("postgresql://") :]
        return v

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    @property
    def database_backend(self) -> str:
        if self.DATABASE_URL.startswith(("postgresql", "postgres://")):
            return "postgresql"
        if self.DATABASE_URL.startswith("sqlite"):
            return "sqlite-dev-fallback"
        return "other"


settings = Settings()
