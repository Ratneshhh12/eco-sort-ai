from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.middleware.auth import get_current_user, require_roles
from app.models.settings import NotificationPreference, SystemSettings
from app.models.user import User, UserRole
from app.schemas.auth import validate_password_strength
from app.schemas.user import UserResponse

router = APIRouter(tags=["Profile & Settings"])


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=7, max_length=30)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_pw(cls, v: str) -> str:
        return validate_password_strength(v)


class NotificationPrefResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    in_app_enabled: bool
    email_enabled: bool
    urgent_alerts: bool
    assignment_alerts: bool
    status_updates: bool
    smtp_configured: bool = False


class NotificationPrefUpdateRequest(BaseModel):
    in_app_enabled: Optional[bool] = None
    email_enabled: Optional[bool] = None
    urgent_alerts: Optional[bool] = None
    assignment_alerts: Optional[bool] = None
    status_updates: Optional[bool] = None


class SystemSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    organization_name: str
    contact_email: str
    contact_phone: str
    default_priority: str
    overdue_threshold_hours: int
    repeated_ward_threshold: int


class SystemSettingsUpdateRequest(BaseModel):
    organization_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    contact_email: Optional[str] = Field(default=None, max_length=255)
    contact_phone: Optional[str] = Field(default=None, max_length=40)
    default_priority: Optional[str] = Field(default=None, pattern="^(low|medium|high|critical)$")
    overdue_threshold_hours: Optional[int] = Field(default=None, ge=1, le=720)
    repeated_ward_threshold: Optional[int] = Field(default=None, ge=2, le=100)


@router.get("/profile", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/profile", response_model=UserResponse)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    current_user.full_name = payload.full_name.strip()
    current_user.phone = payload.phone.strip()
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/profile/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}


def _get_or_create_prefs(db: Session, user_id: str) -> NotificationPreference:
    prefs = db.scalar(
        select(NotificationPreference).where(NotificationPreference.user_id == user_id)
    )
    if prefs is None:
        prefs = NotificationPreference(user_id=user_id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.get("/profile/notifications", response_model=NotificationPrefResponse)
def get_notification_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationPrefResponse:
    prefs = _get_or_create_prefs(db, current_user.id)
    return NotificationPrefResponse(
        in_app_enabled=prefs.in_app_enabled,
        email_enabled=prefs.email_enabled,
        urgent_alerts=prefs.urgent_alerts,
        assignment_alerts=prefs.assignment_alerts,
        status_updates=prefs.status_updates,
        smtp_configured=settings.SMTP_CONFIGURED,
    )


@router.patch("/profile/notifications", response_model=NotificationPrefResponse)
def update_notification_preferences(
    payload: NotificationPrefUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationPrefResponse:
    prefs = _get_or_create_prefs(db, current_user.id)
    for field in (
        "in_app_enabled",
        "email_enabled",
        "urgent_alerts",
        "assignment_alerts",
        "status_updates",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(prefs, field, val)
    db.commit()
    db.refresh(prefs)
    return NotificationPrefResponse(
        in_app_enabled=prefs.in_app_enabled,
        email_enabled=prefs.email_enabled,
        urgent_alerts=prefs.urgent_alerts,
        assignment_alerts=prefs.assignment_alerts,
        status_updates=prefs.status_updates,
        smtp_configured=settings.SMTP_CONFIGURED,
    )


def _get_or_create_system_settings(db: Session) -> SystemSettings:
    sys_settings = db.scalar(select(SystemSettings).where(SystemSettings.id == "default"))
    if sys_settings is None:
        sys_settings = SystemSettings(id="default")
        db.add(sys_settings)
        db.commit()
        db.refresh(sys_settings)
    return sys_settings


@router.get("/admin/settings", response_model=SystemSettingsResponse)
def get_admin_settings(
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> SystemSettingsResponse:
    return SystemSettingsResponse.model_validate(_get_or_create_system_settings(db))


@router.patch("/admin/settings", response_model=SystemSettingsResponse)
def update_admin_settings(
    payload: SystemSettingsUpdateRequest,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> SystemSettingsResponse:
    sys_settings = _get_or_create_system_settings(db)
    for field in (
        "organization_name",
        "contact_email",
        "contact_phone",
        "default_priority",
        "overdue_threshold_hours",
        "repeated_ward_threshold",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(sys_settings, field, val)
    db.commit()
    db.refresh(sys_settings)
    return SystemSettingsResponse.model_validate(sys_settings)
