from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import require_roles
from app.models.complaint import Complaint, ComplaintHistory, ComplaintStatus
from app.models.user import User, UserRole
from app.schemas.complaint import (
    CitizenDashboardResponse,
    ComplaintHistoryResponse,
    ComplaintResponse,
)
from app.schemas.user import UserResponse, UserStatusUpdateRequest

router = APIRouter(tags=["Dashboards"])


def _build_citizen_dashboard(current_user: User, db: Session) -> CitizenDashboardResponse:
    total_reports = (
        db.scalar(
            select(func.count())
            .select_from(Complaint)
            .where(Complaint.citizen_id == current_user.id)
        )
        or 0
    )
    pending_reports = (
        db.scalar(
            select(func.count())
            .select_from(Complaint)
            .where(
                Complaint.citizen_id == current_user.id,
                Complaint.status.in_(
                    [ComplaintStatus.pending, ComplaintStatus.under_review]
                ),
            )
        )
        or 0
    )
    in_progress = (
        db.scalar(
            select(func.count())
            .select_from(Complaint)
            .where(
                Complaint.citizen_id == current_user.id,
                Complaint.status.in_(
                    [
                        ComplaintStatus.assigned,
                        ComplaintStatus.in_progress,
                        ComplaintStatus.resolution_submitted,
                    ]
                ),
            )
        )
        or 0
    )
    resolved = (
        db.scalar(
            select(func.count())
            .select_from(Complaint)
            .where(
                Complaint.citizen_id == current_user.id,
                Complaint.status == ComplaintStatus.resolved,
            )
        )
        or 0
    )

    recent_reports = db.scalars(
        select(Complaint)
        .where(Complaint.citizen_id == current_user.id)
        .order_by(Complaint.created_at.desc())
        .limit(5)
    ).all()

    recent_activity = db.scalars(
        select(ComplaintHistory)
        .join(Complaint, ComplaintHistory.complaint_id == Complaint.id)
        .where(Complaint.citizen_id == current_user.id)
        .order_by(ComplaintHistory.created_at.desc())
        .limit(6)
    ).all()

    return CitizenDashboardResponse(
        role="citizen",
        phase="Phase 2 Core Functionality",
        user_name=current_user.full_name,
        stats={
            "total_reports": total_reports,
            "pending_reports": pending_reports,
            "in_progress": in_progress,
            "resolved": resolved,
        },
        recent_reports=[ComplaintResponse.model_validate(r) for r in recent_reports],
        recent_activity=[ComplaintHistoryResponse.model_validate(h) for h in recent_activity],
    )


@router.get("/citizen/dashboard", response_model=CitizenDashboardResponse)
def citizen_dashboard(
    current_user: User = Depends(require_roles(UserRole.citizen)),
    db: Session = Depends(get_db),
) -> CitizenDashboardResponse:
    return _build_citizen_dashboard(current_user, db)


@router.get("/citizen/overview", response_model=CitizenDashboardResponse)
def citizen_overview(
    current_user: User = Depends(require_roles(UserRole.citizen)),
    db: Session = Depends(get_db),
) -> CitizenDashboardResponse:
    return _build_citizen_dashboard(current_user, db)


@router.get("/admin/overview")
def admin_overview(
    current_user: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    open_complaints = (
        db.scalar(
            select(func.count())
            .select_from(Complaint)
            .where(Complaint.status != ComplaintStatus.resolved)
        )
        or 0
    )
    active_staff = (
        db.scalar(
            select(func.count())
            .select_from(User)
            .where(User.role == UserRole.staff)
        )
        or 0
    )
    wards_monitored = (
        db.scalar(select(func.count(func.distinct(Complaint.ward)))) or 0
    )
    return {
        "role": "admin",
        "phase": "Phase 2 Core Functionality",
        "user_name": current_user.full_name,
        "summary": {
            "open_complaints": open_complaints,
            "active_staff": active_staff,
            "wards_monitored": wards_monitored,
        },
        "notice": "Full municipal dispatch and ward analytics activate in Phase 3.",
    }


@router.get("/admin/users", response_model=list[UserResponse])
def list_users_for_admin(
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    users = db.scalars(select(User).order_by(User.created_at.desc())).all()
    return [UserResponse.model_validate(u) for u in users]


@router.patch("/admin/users/{user_id}/status", response_model=UserResponse)
def update_user_status(
    user_id: str,
    payload: UserStatusUpdateRequest,
    current_admin: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> UserResponse:
    if user_id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot modify their own account status here.",
        )
    target = db.scalar(select(User).where(User.id == user_id))
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    target.account_status = payload.account_status
    db.commit()
    db.refresh(target)
    return UserResponse.model_validate(target)


@router.get("/staff/overview")
def staff_overview(
    current_user: User = Depends(require_roles(UserRole.staff)),
) -> dict:
    return {
        "role": "staff",
        "phase": "Phase 1 Foundation",
        "user_name": current_user.full_name,
        "summary": {
            "assigned_tasks": 0,
            "pending_tasks": 0,
            "completed_today": 0,
        },
        "notice": "Field assignment and resolution evidence uploads activate in Phase 3.",
    }
