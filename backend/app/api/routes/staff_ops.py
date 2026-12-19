from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import require_roles
from app.models.complaint import (
    Complaint,
    ComplaintHistory,
    ComplaintPriority,
    ComplaintStatus,
)
from app.models.operations import (
    Assignment,
    AssignmentStatus,
    ComplaintResolution,
    VerificationStatus,
)
from app.models.user import User, UserRole
from app.schemas.complaint import ComplaintHistoryResponse
from app.schemas.operations import ResolutionResponse, StaffUnableRequest
from app.services.file_storage import validate_and_save_image
from app.services.notifications import create_notification, notify_admins
from app.services.operations_service import transition_complaint_status

router = APIRouter(prefix="/staff", tags=["Staff Operations"])


def _ensure_dt_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _get_staff_complaint_and_assignment(
    db: Session,
    complaint_id: str,
    staff_user: User,
) -> tuple[Complaint, Optional[Assignment]]:
    complaint = db.scalar(select(Complaint).where(Complaint.id == complaint_id))
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task complaint not found.",
        )
    if complaint.assigned_staff_id != staff_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access a task not assigned to you.",
        )
    assignment = db.scalar(
        select(Assignment)
        .where(
            Assignment.complaint_id == complaint.id,
            Assignment.staff_id == staff_user.id,
        )
        .order_by(Assignment.created_at.desc())
    )
    return complaint, assignment


def _serialize_task(
    complaint: Complaint,
    assignment: Optional[Assignment],
    now: datetime,
) -> dict:
    deadline = _ensure_dt_utc(assignment.deadline) if assignment else None
    is_overdue = bool(
        deadline
        and deadline < now
        and complaint.status
        not in (ComplaintStatus.resolved, ComplaintStatus.resolution_submitted)
    )
    return {
        "complaint_id": complaint.id,
        "complaint_number": complaint.complaint_number,
        "title": complaint.title,
        "description": complaint.description,
        "category": complaint.category,
        "address": complaint.address,
        "city": complaint.city,
        "ward": complaint.ward,
        "landmark": complaint.landmark,
        "latitude": complaint.latitude,
        "longitude": complaint.longitude,
        "priority": complaint.priority.value,
        "status": complaint.status.value,
        "image_path": complaint.image_path,
        "assignment_id": assignment.id if assignment else None,
        "assignment_status": assignment.status.value if assignment else None,
        "instructions": assignment.instructions if assignment else None,
        "deadline": deadline.isoformat() if deadline else None,
        "assigned_at": assignment.created_at.isoformat() if assignment else None,
        "is_overdue": is_overdue,
        "reassignment_requested": assignment.reassignment_requested if assignment else False,
        "created_at": complaint.created_at.isoformat(),
    }


@router.get("/dashboard")
def staff_dashboard(
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    now = datetime.now(timezone.utc)
    today_date = now.date()
    complaints = db.scalars(
        select(Complaint)
        .where(Complaint.assigned_staff_id == current_user.id)
        .order_by(Complaint.updated_at.desc())
    ).all()

    tasks = []
    today_assigned = 0
    pending_tasks = 0
    in_progress = 0
    completed = 0
    urgent_tasks = 0

    for c in complaints:
        assignment = db.scalar(
            select(Assignment)
            .where(
                Assignment.complaint_id == c.id,
                Assignment.staff_id == current_user.id,
            )
            .order_by(Assignment.created_at.desc())
        )
        if assignment and assignment.created_at.date() == today_date:
            today_assigned += 1
        if c.status in (ComplaintStatus.assigned, ComplaintStatus.accepted):
            pending_tasks += 1
        elif c.status in (ComplaintStatus.in_progress, ComplaintStatus.resolution_submitted):
            in_progress += 1
        elif c.status == ComplaintStatus.resolved:
            completed += 1
        if (
            c.priority in (ComplaintPriority.high, ComplaintPriority.critical)
            and c.status != ComplaintStatus.resolved
        ):
            urgent_tasks += 1
        tasks.append(_serialize_task(c, assignment, now))

    return {
        "role": "staff",
        "user_name": current_user.full_name,
        "stats": {
            "today_assigned": today_assigned,
            "pending_tasks": pending_tasks,
            "in_progress": in_progress,
            "completed": completed,
            "urgent_tasks": urgent_tasks,
        },
        "tasks": tasks,
    }


@router.get("/tasks")
def list_staff_tasks(
    filter_by: str = Query(
        default="all",
        pattern="^(all|new|accepted|in_progress|completed|urgent)$",
    ),
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> list[dict]:
    now = datetime.now(timezone.utc)
    complaints = db.scalars(
        select(Complaint)
        .where(Complaint.assigned_staff_id == current_user.id)
        .order_by(Complaint.updated_at.desc())
    ).all()

    result = []
    for c in complaints:
        if filter_by == "new" and c.status != ComplaintStatus.assigned:
            continue
        if filter_by == "accepted" and c.status != ComplaintStatus.accepted:
            continue
        if filter_by == "in_progress" and c.status not in (
            ComplaintStatus.in_progress,
            ComplaintStatus.resolution_submitted,
        ):
            continue
        if filter_by == "completed" and c.status != ComplaintStatus.resolved:
            continue
        if filter_by == "urgent" and (
            c.priority not in (ComplaintPriority.high, ComplaintPriority.critical)
            or c.status == ComplaintStatus.resolved
        ):
            continue

        assignment = db.scalar(
            select(Assignment)
            .where(
                Assignment.complaint_id == c.id,
                Assignment.staff_id == current_user.id,
            )
            .order_by(Assignment.created_at.desc())
        )
        result.append(_serialize_task(c, assignment, now))
    return result


@router.get("/tasks/{complaint_id}")
def get_staff_task_detail(
    complaint_id: str,
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    now = datetime.now(timezone.utc)
    complaint, assignment = _get_staff_complaint_and_assignment(db, complaint_id, current_user)
    history = db.scalars(
        select(ComplaintHistory)
        .where(ComplaintHistory.complaint_id == complaint.id)
        .order_by(ComplaintHistory.created_at.asc())
    ).all()
    resolutions = db.scalars(
        select(ComplaintResolution)
        .where(ComplaintResolution.complaint_id == complaint.id)
        .order_by(ComplaintResolution.submitted_at.desc())
    ).all()

    return {
        **_serialize_task(complaint, assignment, now),
        "resolution_notes": complaint.resolution_notes,
        "resolution_image_path": complaint.resolution_image_path,
        "history": [ComplaintHistoryResponse.model_validate(h) for h in history],
        "resolutions": [
            ResolutionResponse(
                **{
                    "id": r.id,
                    "complaint_id": r.complaint_id,
                    "staff_id": r.staff_id,
                    "staff_name": current_user.full_name,
                    "notes": r.notes,
                    "completion_image_path": r.completion_image_path,
                    "submitted_at": r.submitted_at,
                    "verification_status": r.verification_status,
                    "verified_by": r.verified_by,
                    "verified_at": r.verified_at,
                    "rejection_reason": r.rejection_reason,
                }
            )
            for r in resolutions
        ],
    }


@router.post("/tasks/{complaint_id}/accept")
def accept_task(
    complaint_id: str,
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    complaint, assignment = _get_staff_complaint_and_assignment(db, complaint_id, current_user)
    if complaint.status != ComplaintStatus.assigned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot accept task from status '{complaint.status.value}'.",
        )
    transition_complaint_status(
        db,
        complaint=complaint,
        new_status=ComplaintStatus.accepted,
        actor_id=current_user.id,
        notes=f"Assignment accepted by {current_user.full_name}.",
        enforce_admin_rules=False,
    )
    if assignment:
        assignment.status = AssignmentStatus.accepted
    db.commit()
    return {"message": "Assignment accepted.", "status": complaint.status.value}


@router.post("/tasks/{complaint_id}/start")
def start_task(
    complaint_id: str,
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    complaint, assignment = _get_staff_complaint_and_assignment(db, complaint_id, current_user)
    if complaint.status not in (ComplaintStatus.assigned, ComplaintStatus.accepted):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot start work from status '{complaint.status.value}'.",
        )
    transition_complaint_status(
        db,
        complaint=complaint,
        new_status=ComplaintStatus.in_progress,
        actor_id=current_user.id,
        notes=f"Field work started by {current_user.full_name}.",
        enforce_admin_rules=False,
    )
    if assignment:
        assignment.status = AssignmentStatus.in_progress
    create_notification(
        db,
        user_id=complaint.citizen_id,
        title="Work Started on Your Report",
        message=f"Sanitation staff started working on {complaint.complaint_number}.",
        category="status_update",
        related_complaint_id=complaint.id,
    )
    db.commit()
    return {"message": "Work started.", "status": complaint.status.value}


@router.post("/tasks/{complaint_id}/progress")
def add_progress_note(
    complaint_id: str,
    notes: str = Form(..., min_length=3, max_length=500),
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    complaint, _ = _get_staff_complaint_and_assignment(db, complaint_id, current_user)
    history = ComplaintHistory(
        complaint_id=complaint.id,
        previous_status=complaint.status.value,
        new_status=complaint.status.value,
        updated_by=current_user.id,
        notes=f"Field update: {notes.strip()}",
    )
    db.add(history)
    db.commit()
    return {"message": "Progress note recorded."}


@router.post("/tasks/{complaint_id}/resolution")
async def submit_resolution(
    complaint_id: str,
    notes: str = Form(..., min_length=5, max_length=1000),
    image: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    complaint, assignment = _get_staff_complaint_and_assignment(db, complaint_id, current_user)
    if complaint.status not in (
        ComplaintStatus.accepted,
        ComplaintStatus.in_progress,
        ComplaintStatus.reopened,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot submit resolution from status '{complaint.status.value}'. Start work first.",
        )

    saved_image: Optional[str] = None
    if image is not None and image.filename:
        saved_image, _ = await validate_and_save_image(image, "resolutions")

    resolution = ComplaintResolution(
        complaint_id=complaint.id,
        staff_id=current_user.id,
        notes=notes.strip(),
        completion_image_path=saved_image,
        verification_status=VerificationStatus.pending_review,
    )
    db.add(resolution)

    complaint.resolution_notes = notes.strip()
    if saved_image:
        complaint.resolution_image_path = saved_image

    transition_complaint_status(
        db,
        complaint=complaint,
        new_status=ComplaintStatus.resolution_submitted,
        actor_id=current_user.id,
        notes=f"Resolution submitted by {current_user.full_name} for admin verification.",
        enforce_admin_rules=False,
    )
    if assignment:
        assignment.status = AssignmentStatus.completed

    notify_admins(
        db,
        title="Resolution Pending Verification",
        message=f"{complaint.complaint_number} resolution submitted by {current_user.full_name}.",
        category="resolution",
        related_complaint_id=complaint.id,
    )
    create_notification(
        db,
        user_id=complaint.citizen_id,
        title="Resolution Submitted",
        message=f"Cleanup has been completed for {complaint.complaint_number} and is awaiting admin verification.",
        category="resolution",
        related_complaint_id=complaint.id,
    )
    db.commit()
    return {
        "message": "Resolution submitted for administrator verification.",
        "status": complaint.status.value,
        "resolution_id": resolution.id,
    }


@router.post("/tasks/{complaint_id}/reassignment-request")
def request_reassignment(
    complaint_id: str,
    payload: StaffUnableRequest,
    current_user: User = Depends(require_roles(UserRole.staff)),
    db: Session = Depends(get_db),
) -> dict:
    complaint, assignment = _get_staff_complaint_and_assignment(db, complaint_id, current_user)
    if assignment:
        assignment.unable_reason = payload.reason.strip()
        assignment.reassignment_requested = payload.request_reassignment
        assignment.status = AssignmentStatus.unable_to_resolve

    history = ComplaintHistory(
        complaint_id=complaint.id,
        previous_status=complaint.status.value,
        new_status=complaint.status.value,
        updated_by=current_user.id,
        notes=f"Staff flagged unable to resolve / requested reassignment: {payload.reason.strip()}",
    )
    db.add(history)

    notify_admins(
        db,
        title="Staff Reassignment Requested",
        message=f"{current_user.full_name} requested assistance/reassignment for {complaint.complaint_number}: {payload.reason.strip()}",
        category="alert",
        related_complaint_id=complaint.id,
    )
    db.commit()
    return {"message": "Reassignment/assistance request sent to municipal administrators."}
