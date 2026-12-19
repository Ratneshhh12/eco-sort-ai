from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)
from app.models.password_reset import PasswordResetToken
from app.models.user import AccountStatus, User, UserRole
from app.schemas.auth import LoginRequest, RegisterRequest


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, bool]:
    """Register a new user enforcing role-based security rules."""
    if payload.role == UserRole.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Administrator accounts cannot be created through public registration. "
                "Contact your municipal system administrator."
            ),
        )

    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    requires_approval = payload.role == UserRole.staff
    account_status = (
        AccountStatus.pending_approval if requires_approval else AccountStatus.active
    )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=payload.role,
        account_status=account_status,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user, requires_approval


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str, int]:
    """Authenticate a user and return (user, jwt_token, expires_in_seconds)."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.account_status == AccountStatus.pending_approval:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your staff account is pending administrator approval.",
        )
    if user.account_status != AccountStatus.active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive. Contact support or your administrator.",
        )

    expire_minutes = (
        settings.ACCESS_TOKEN_EXPIRE_MINUTES * 24 * 7
        if payload.remember_me
        else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    token = create_access_token(
        subject=user.id,
        role=user.role.value,
        expires_delta=timedelta(minutes=expire_minutes),
    )
    return user, token, expire_minutes * 60


def request_password_reset(db: Session, email: str) -> dict:
    """Create a password reset token. Never pretends email was sent if SMTP is unconfigured."""
    if not settings.SMTP_CONFIGURED:
        if settings.is_production:
            return {
                "email_configured": False,
                "message": (
                    "Password reset email delivery is not configured. "
                    "Please contact your system administrator."
                ),
                "dev_reset_token": None,
                "dev_only_notice": None,
            }

        user = db.scalar(select(User).where(User.email == email))
        dev_token: str | None = None
        if user is not None:
            raw_token, token_hash = generate_reset_token()
            reset_record = PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
            )
            db.add(reset_record)
            db.commit()
            dev_token = raw_token

        return {
            "email_configured": False,
            "message": (
                "Password reset email delivery is not configured in this environment. "
                "No email was sent."
            ),
            "dev_reset_token": dev_token,
            "dev_only_notice": (
                "Development-only reset workflow active: use the generated reset token "
                "below within 15 minutes. In production, tokens are never returned in API responses."
            ),
        }

    # Placeholder for production SMTP integration when SMTP_CONFIGURED=true
    return {
        "email_configured": True,
        "message": "If an account exists for that email, reset instructions have been queued.",
        "dev_reset_token": None,
        "dev_only_notice": None,
    }


def complete_password_reset(db: Session, raw_token: str, new_password: str) -> None:
    """Validate reset token and update user password."""
    token_hash = hash_reset_token(raw_token)
    record = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    )
    now = datetime.now(timezone.utc)
    if record is None or record.used_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used password reset token.",
        )

    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset token has expired.",
        )

    user = db.scalar(select(User).where(User.id == record.user_id))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated user account not found.",
        )

    user.password_hash = hash_password(new_password)
    record.used_at = now
    db.commit()


def ensure_initial_admin(db: Session) -> None:
    """Create initial environment-configured admin if no admin exists and password is set."""
    if not settings.INITIAL_ADMIN_EMAIL or not settings.INITIAL_ADMIN_PASSWORD:
        return

    existing_admin = db.scalar(select(User).where(User.role == UserRole.admin))
    if existing_admin is not None:
        return

    email = settings.INITIAL_ADMIN_EMAIL.strip().lower()
    existing_email = db.scalar(select(User).where(User.email == email))
    if existing_email is not None:
        return

    admin_user = User(
        full_name=settings.INITIAL_ADMIN_NAME,
        email=email,
        phone=settings.INITIAL_ADMIN_PHONE,
        password_hash=hash_password(settings.INITIAL_ADMIN_PASSWORD),
        role=UserRole.admin,
        account_status=AccountStatus.active,
    )
    db.add(admin_user)
    db.commit()
