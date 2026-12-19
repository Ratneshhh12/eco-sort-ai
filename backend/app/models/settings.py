from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    in_app_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    urgent_alerts: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    assignment_alerts: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    status_updates: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
    )


class SystemSettings(Base):
    __tablename__ = "system_settings"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default="default",
    )
    organization_name: Mapped[str] = mapped_column(
        String(160),
        nullable=False,
        default="EcoSort Municipal Operations",
    )
    contact_email: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        default="operations@ecosort.ai",
    )
    contact_phone: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
        default="+1-555-010-0000",
    )
    default_priority: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="medium",
    )
    overdue_threshold_hours: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=48,
    )
    repeated_ward_threshold: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=5,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
    )
