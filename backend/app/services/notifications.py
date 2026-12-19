from typing import Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.operations import Notification
from app.models.user import AccountStatus, User, UserRole


def create_notification(
    db: Session,
    *,
    user_id: str,
    title: str,
    message: str,
    category: str,
    related_complaint_id: Optional[str] = None,
) -> Notification:
    note = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category=category,
        related_complaint_id=related_complaint_id,
    )
    db.add(note)
    return note


def notify_admins(
    db: Session,
    *,
    title: str,
    message: str,
    category: str,
    related_complaint_id: Optional[str] = None,
) -> None:
    admin_ids = db.scalars(
        select(User.id).where(
            User.role == UserRole.admin,
            User.account_status == AccountStatus.active,
        )
    ).all()
    for admin_id in admin_ids:
        create_notification(
            db,
            user_id=admin_id,
            title=title,
            message=message,
            category=category,
            related_complaint_id=related_complaint_id,
        )
