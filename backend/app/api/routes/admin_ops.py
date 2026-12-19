from collections import defaultdict
from datetime import datetime, timedelta, timezone
import json
import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password
from app.middleware.auth import require_roles
from app.models.complaint import (
    Complaint,
    ComplaintHistory,
    ComplaintPriority,
    ComplaintStatus,
)
from app.models.operations import (
    Assignment,
    AssignmentHistory,
    AssignmentStatus,
    ComplaintResolution,
    StaffProfile,
    VerificationStatus,
    Ward,
)
from app.models.user import AccountStatus, User, UserRole
from app.schemas.complaint import COMPLAINT_CATEGORIES, ComplaintHistoryResponse
from app.schemas.operations import (
    AdminComplaintReviewRequest,
    AssignmentCreateRequest,
    AssignmentHistoryResponse,
    AssignmentReassignRequest,
    AssignmentResponse,
    ResolutionResponse,
    StaffCreateRequest,
    StaffMemberResponse,
    StaffUpdateRequest,
    StaffWorkloadSummary,
    VerifyResolutionRequest,
    WardCreateRequest,
    WardResponse,
    WardUpdateRequest,
)
from app.services.notifications import create_notification
from app.services.operations_service import transition_complaint_status

router = APIRouter(prefix="/admin", tags=["Admin Operations"])


def _dt_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _compute_staff_workload(db: Session, staff_user_id: str, now: datetime) -> StaffWorkloadSummary:
    assignments = db.scalars(
        select(Assignment).where(Assignment.staff_id == staff_user_id)
    ).all()
    total = len(assignments)
    pending = sum(1 for a in assignments if a.status == AssignmentStatus.assigned)
    active = sum(
        1
        for a in assignments
        if a.status in (AssignmentStatus.accepted, AssignmentStatus.in_progress)
    )
    completed = sum(1 for a in assignments if a.status == AssignmentStatus.completed)
    overdue = sum(
        1
        for a in assignments
        if a.deadline
        and _dt_utc(a.deadline) < now
        and a.status not in (AssignmentStatus.completed, AssignmentStatus.reassigned)
    )
    return StaffWorkloadSummary(
        total_assigned=total,
        pending_tasks=pending,
        active_tasks=active,
        completed_tasks=completed,
        overdue_tasks=overdue,
    )


def _next_staff_code(db: Session) -> str:
    count = db.scalar(select(func.count()).select_from(StaffProfile)) or 0
    return f"STF-{count + 1:04d}"


def _ensure_staff_profile(db: Session, user: User) -> StaffProfile:
    profile = db.scalar(select(StaffProfile).where(StaffProfile.user_id == user.id))
    if profile is None:
        profile = StaffProfile(
            user_id=user.id,
            staff_code=_next_staff_code(db),
            availability="available",
        )
        db.add(profile)
        db.flush()
    return profile


@router.get("/dashboard")
def admin_dashboard(
    trend_range: str = Query(default="daily", pattern="^(daily|weekly|monthly)$"),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    now = datetime.now(timezone.utc)
    all_complaints = db.scalars(
        select(Complaint).order_by(Complaint.created_at.desc())
    ).all()
    all_assignments = db.scalars(select(Assignment)).all()

    total_complaints = len(all_complaints)
    pending_complaints = sum(
        1
        for c in all_complaints
        if c.status in (ComplaintStatus.pending, ComplaintStatus.under_review)
    )
    assigned_complaints = sum(
        1
        for c in all_complaints
        if c.status in (ComplaintStatus.assigned, ComplaintStatus.accepted)
    )
    in_progress_complaints = sum(
        1
        for c in all_complaints
        if c.status in (ComplaintStatus.in_progress, ComplaintStatus.resolution_submitted)
    )
    resolved_complaints = sum(
        1 for c in all_complaints if c.status == ComplaintStatus.resolved
    )

    overdue_complaint_ids = {
        a.complaint_id
        for a in all_assignments
        if a.deadline
        and _dt_utc(a.deadline) < now
        and a.status not in (AssignmentStatus.completed, AssignmentStatus.reassigned)
    }
    overdue_complaints = len(overdue_complaint_ids)

    # Average resolution time in hours
    resolved_durations = [
        (_dt_utc(c.updated_at) - _dt_utc(c.created_at)).total_seconds() / 3600.0
        for c in all_complaints
        if c.status == ComplaintStatus.resolved and c.updated_at and c.created_at
    ]
    avg_resolution_hours = (
        round(sum(resolved_durations) / len(resolved_durations), 1)
        if resolved_durations
        else 0.0
    )
    resolution_rate = (
        round((resolved_complaints / total_complaints) * 100.0, 1)
        if total_complaints > 0
        else 0.0
    )

    # Priority breakdown
    priority_counts = {
        "urgent": sum(1 for c in all_complaints if c.priority == ComplaintPriority.critical),
        "high": sum(1 for c in all_complaints if c.priority == ComplaintPriority.high),
        "medium": sum(1 for c in all_complaints if c.priority == ComplaintPriority.medium),
        "low": sum(1 for c in all_complaints if c.priority == ComplaintPriority.low),
    }

    # Ward performance from actual complaints
    ward_stats_map: dict[str, dict] = {}
    for c in all_complaints:
        w_key = c.ward or "Unassigned"
        if w_key not in ward_stats_map:
            ward_stats_map[w_key] = {
                "ward": w_key,
                "total": 0,
                "pending": 0,
                "resolved": 0,
            }
        ward_stats_map[w_key]["total"] += 1
        if c.status in (ComplaintStatus.pending, ComplaintStatus.under_review):
            ward_stats_map[w_key]["pending"] += 1
        if c.status == ComplaintStatus.resolved:
            ward_stats_map[w_key]["resolved"] += 1

    ward_performance = [
        {
            **w,
            "resolution_rate": round((w["resolved"] / w["total"]) * 100.0, 1)
            if w["total"] > 0
            else 0.0,
        }
        for w in ward_stats_map.values()
    ]

    # Category chart
    category_counts: dict[str, int] = defaultdict(int)
    for c in all_complaints:
        category_counts[c.category] += 1
    waste_category_chart = [
        {"category": k, "count": v}
        for k, v in sorted(category_counts.items(), key=lambda item: -item[1])
    ]

    # Trend chart (daily / weekly / monthly)
    trend_buckets: dict[str, int] = defaultdict(int)
    for c in all_complaints:
        dt = _dt_utc(c.created_at)
        if not dt:
            continue
        if trend_range == "daily":
            key = dt.strftime("%Y-%m-%d")
        elif trend_range == "weekly":
            iso = dt.isocalendar()
            key = f"{iso.year}-W{iso.week:02d}"
        else:
            key = dt.strftime("%Y-%m")
        trend_buckets[key] += 1
    complaint_trends = [
        {"period": k, "count": v} for k, v in sorted(trend_buckets.items())
    ]

    # Staff lookup for recent complaints
    staff_users = {
        u.id: u.full_name
        for u in db.scalars(select(User).where(User.role == UserRole.staff)).all()
    }
    recent_complaints = [
        {
            "id": c.id,
            "complaint_number": c.complaint_number,
            "title": c.title,
            "category": c.category,
            "ward": c.ward,
            "priority": c.priority.value,
            "status": c.status.value,
            "assigned_staff_name": staff_users.get(c.assigned_staff_id)
            if c.assigned_staff_id
            else None,
            "created_at": c.created_at.isoformat(),
        }
        for c in all_complaints[:8]
    ]

    # Operational monitoring & data-backed recommendations
    unassigned_urgent = [
        c
        for c in all_complaints
        if c.assigned_staff_id is None
        and c.status in (ComplaintStatus.pending, ComplaintStatus.under_review, ComplaintStatus.reopened)
        and c.priority in (ComplaintPriority.high, ComplaintPriority.critical)
    ]
    awaiting_verification = [
        c for c in all_complaints if c.status == ComplaintStatus.resolution_submitted
    ]
    reopened_complaints = [
        c for c in all_complaints if c.status == ComplaintStatus.reopened
    ]
    reassignment_requests = [
        a for a in all_assignments if a.reassignment_requested
    ]

    recommendations = []
    if unassigned_urgent:
        recommendations.append(
            f"Assign {len(unassigned_urgent)} unassigned high/urgent complaint(s) immediately."
        )
    if awaiting_verification:
        recommendations.append(
            f"Review {len(awaiting_verification)} submitted resolution(s) awaiting verification."
        )
    if overdue_complaints:
        recommendations.append(
            f"Follow up on {overdue_complaints} overdue task(s) past deadline."
        )
    if reassignment_requests:
        recommendations.append(
            f"Process {len(reassignment_requests)} staff reassignment request(s)."
        )

    return {
        "metrics": {
            "total_complaints": total_complaints,
            "pending_complaints": pending_complaints,
            "assigned_complaints": assigned_complaints,
            "in_progress": in_progress_complaints,
            "resolved_complaints": resolved_complaints,
            "overdue_complaints": overdue_complaints,
            "avg_resolution_hours": avg_resolution_hours,
            "resolution_rate": resolution_rate,
        },
        "priority_counts": priority_counts,
        "ward_performance": ward_performance,
        "complaint_trends": complaint_trends,
        "waste_category_chart": waste_category_chart,
        "recent_complaints": recent_complaints,
        "monitoring": {
            "unassigned_count": sum(
                1
                for c in all_complaints
                if c.assigned_staff_id is None
                and c.status not in (ComplaintStatus.resolved, ComplaintStatus.rejected)
            ),
            "awaiting_verification_count": len(awaiting_verification),
            "reopened_count": len(reopened_complaints),
            "overdue_count": overdue_complaints,
            "reassignment_requests_count": len(reassignment_requests),
            "recommendations": recommendations,
        },
    }


@router.get("/complaints")
def list_admin_complaints(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    priority: Optional[ComplaintPriority] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    sort_by: str = Query(default="created_at", pattern="^(created_at|priority|status)$"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=50),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    conditions = []
    if search:
        term = f"%{search.strip()}%"
        conditions.append(
            or_(
                Complaint.complaint_number.ilike(term),
                Complaint.title.ilike(term),
                Complaint.ward.ilike(term),
            )
        )
    if status_filter is not None:
        conditions.append(Complaint.status == status_filter)
    if category:
        conditions.append(Complaint.category == category)
    if ward:
        conditions.append(Complaint.ward.ilike(f"%{ward.strip()}%"))
    if priority is not None:
        conditions.append(Complaint.priority == priority)
    if date_from:
        conditions.append(Complaint.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        conditions.append(Complaint.created_at <= datetime.fromisoformat(f"{date_to}T23:59:59"))

    order_col = getattr(Complaint, sort_by)
    order_expr = order_col.desc() if sort_dir == "desc" else order_col.asc()

    total = db.scalar(select(func.count()).select_from(Complaint).where(*conditions)) or 0
    total_pages = max(1, math.ceil(total / page_size))

    rows = db.scalars(
        select(Complaint)
        .where(*conditions)
        .order_by(order_expr)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    staff_map = {
        u.id: u.full_name
        for u in db.scalars(select(User).where(User.role == UserRole.staff)).all()
    }

    return {
        "items": [
            {
                "id": c.id,
                "complaint_number": c.complaint_number,
                "title": c.title,
                "category": c.category,
                "ward": c.ward,
                "city": c.city,
                "priority": c.priority.value,
                "status": c.status.value,
                "assigned_staff_id": c.assigned_staff_id,
                "assigned_staff_name": staff_map.get(c.assigned_staff_id)
                if c.assigned_staff_id
                else None,
                "created_at": c.created_at.isoformat(),
            }
            for c in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


@router.get("/complaints/{complaint_id}")
def get_admin_complaint_detail(
    complaint_id: str,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    c = db.scalar(
        select(Complaint).where(
            or_(Complaint.id == complaint_id, Complaint.complaint_number == complaint_id)
        )
    )
    if c is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    citizen = db.scalar(select(User).where(User.id == c.citizen_id))
    staff = (
        db.scalar(select(User).where(User.id == c.assigned_staff_id))
        if c.assigned_staff_id
        else None
    )
    history = db.scalars(
        select(ComplaintHistory)
        .where(ComplaintHistory.complaint_id == c.id)
        .order_by(ComplaintHistory.created_at.asc())
    ).all()
    resolutions = db.scalars(
        select(ComplaintResolution)
        .where(ComplaintResolution.complaint_id == c.id)
        .order_by(ComplaintResolution.submitted_at.desc())
    ).all()
    assignments = db.scalars(
        select(Assignment)
        .where(Assignment.complaint_id == c.id)
        .order_by(Assignment.created_at.desc())
    ).all()

    return {
        "id": c.id,
        "complaint_number": c.complaint_number,
        "title": c.title,
        "description": c.description,
        "category": c.category,
        "status": c.status.value,
        "priority": c.priority.value,
        "quantity_estimate": c.quantity_estimate,
        "address": c.address,
        "city": c.city,
        "ward": c.ward,
        "landmark": c.landmark,
        "latitude": c.latitude,
        "longitude": c.longitude,
        "image_path": c.image_path,
        "admin_notes": c.admin_notes,
        "resolution_notes": c.resolution_notes,
        "resolution_image_path": c.resolution_image_path,
        "ai_predicted_category": c.ai_predicted_category,
        "ai_confidence": c.ai_confidence,
        "created_at": c.created_at.isoformat(),
        "updated_at": c.updated_at.isoformat(),
        # Privacy-conscious citizen summary (name only, no phone/password)
        "citizen": {"id": citizen.id, "full_name": citizen.full_name} if citizen else None,
        "assigned_staff": (
            {"id": staff.id, "full_name": staff.full_name, "phone": staff.phone}
            if staff
            else None
        ),
        "history": [ComplaintHistoryResponse.model_validate(h) for h in history],
        "resolutions": [
            ResolutionResponse(
                id=r.id,
                complaint_id=r.complaint_id,
                staff_id=r.staff_id,
                staff_name=staff.full_name if staff and r.staff_id == staff.id else None,
                notes=r.notes,
                completion_image_path=r.completion_image_path,
                submitted_at=r.submitted_at,
                verification_status=r.verification_status,
                verified_by=r.verified_by,
                verified_at=r.verified_at,
                rejection_reason=r.rejection_reason,
            )
            for r in resolutions
        ],
        "latest_assignment_id": assignments[0].id if assignments else None,
    }


@router.post("/complaints/{complaint_id}/review")
def review_complaint(
    complaint_id: str,
    payload: AdminComplaintReviewRequest,
    current_admin: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    c = db.scalar(select(Complaint).where(Complaint.id == complaint_id))
    if c is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    changes = []
    if payload.category and payload.category != c.category:
        if payload.category not in COMPLAINT_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Invalid waste category.",
            )
        changes.append(f"Category changed from {c.category} to {payload.category}")
        c.category = payload.category

    if payload.priority and payload.priority != c.priority:
        changes.append(f"Priority changed from {c.priority.value} to {payload.priority.value}")
        c.priority = payload.priority
        if c.assigned_staff_id:
            create_notification(
                db,
                user_id=c.assigned_staff_id,
                title="Task Priority Updated",
                message=f"{c.complaint_number} priority updated to {payload.priority.value}.",
                category="priority_change",
                related_complaint_id=c.id,
            )

    if payload.admin_notes is not None:
        c.admin_notes = payload.admin_notes.strip()

    if payload.status and payload.status != c.status:
        note_text = payload.admin_notes or ("; ".join(changes) if changes else "Status updated by admin.")
        transition_complaint_status(
            db,
            complaint=c,
            new_status=payload.status,
            actor_id=current_admin.id,
            notes=note_text,
            enforce_admin_rules=True,
        )
        if payload.status == ComplaintStatus.reopened:
            create_notification(
                db,
                user_id=c.citizen_id,
                title="Complaint Reopened",
                message=f"Your complaint {c.complaint_number} has been reopened for further action.",
                category="status_update",
                related_complaint_id=c.id,
            )
    elif changes:
        db.add(
            ComplaintHistory(
                complaint_id=c.id,
                previous_status=c.status.value,
                new_status=c.status.value,
                updated_by=current_admin.id,
                notes="; ".join(changes),
            )
        )

    db.commit()
    return {"message": "Complaint updated successfully.", "status": c.status.value}


@router.post("/complaints/{complaint_id}/assign")
def assign_complaint_to_staff(
    complaint_id: str,
    payload: AssignmentCreateRequest,
    current_admin: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    payload_copy = AssignmentCreateRequest(
        complaint_id=complaint_id,
        staff_id=payload.staff_id,
        deadline=payload.deadline,
        priority=payload.priority,
        instructions=payload.instructions,
    )
    return create_assignment(payload_copy, current_admin, db)


@router.post("/complaints/{complaint_id}/verify-resolution")
def verify_resolution(
    complaint_id: str,
    payload: VerifyResolutionRequest,
    current_admin: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    c = db.scalar(select(Complaint).where(Complaint.id == complaint_id))
    if c is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    if c.status != ComplaintStatus.resolution_submitted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only complaints with status 'resolution_submitted' can be verified.",
        )

    resolution = db.scalar(
        select(ComplaintResolution)
        .where(ComplaintResolution.complaint_id == c.id)
        .order_by(ComplaintResolution.submitted_at.desc())
    )
    if resolution is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No submitted resolution record found for this complaint.",
        )

    now = datetime.now(timezone.utc)
    if payload.decision == "approve":
        resolution.verification_status = VerificationStatus.approved
        resolution.verified_by = current_admin.id
        resolution.verified_at = now
        transition_complaint_status(
            db,
            complaint=c,
            new_status=ComplaintStatus.resolved,
            actor_id=current_admin.id,
            notes=payload.reason or "Resolution verified and approved by administrator.",
            enforce_admin_rules=True,
        )
        create_notification(
            db,
            user_id=c.citizen_id,
            title="Complaint Resolved",
            message=f"Your complaint {c.complaint_number} has been verified as resolved.",
            category="resolution",
            related_complaint_id=c.id,
        )
        if c.assigned_staff_id:
            create_notification(
                db,
                user_id=c.assigned_staff_id,
                title="Resolution Approved",
                message=f"Your resolution for {c.complaint_number} was approved.",
                category="resolution",
                related_complaint_id=c.id,
            )
    else:
        if not payload.reason or len(payload.reason.strip()) < 3:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Please provide a reason when rejecting or requesting additional evidence.",
            )
        resolution.verification_status = (
            VerificationStatus.rejected
            if payload.decision == "reject"
            else VerificationStatus.evidence_requested
        )
        resolution.verified_by = current_admin.id
        resolution.verified_at = now
        resolution.rejection_reason = payload.reason.strip()

        transition_complaint_status(
            db,
            complaint=c,
            new_status=ComplaintStatus.in_progress,
            actor_id=current_admin.id,
            notes=f"Resolution {payload.decision}: {payload.reason.strip()}",
            enforce_admin_rules=True,
        )
        # Re-open assignment so staff can resubmit
        latest_assignment = db.scalar(
            select(Assignment)
            .where(Assignment.complaint_id == c.id)
            .order_by(Assignment.created_at.desc())
        )
        if latest_assignment:
            latest_assignment.status = AssignmentStatus.in_progress
        if c.assigned_staff_id:
            create_notification(
                db,
                user_id=c.assigned_staff_id,
                title="Resolution Returned for Action",
                message=f"{c.complaint_number}: {payload.reason.strip()}",
                category="resolution_rejected",
                related_complaint_id=c.id,
            )

    db.commit()
    return {"message": f"Resolution {payload.decision} processed.", "status": c.status.value}


# ==============================================================================
# STAFF MANAGEMENT
# ==============================================================================

@router.get("/staff", response_model=list[StaffMemberResponse])
def list_staff(
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> list[StaffMemberResponse]:
    now = datetime.now(timezone.utc)
    staff_users = db.scalars(
        select(User).where(User.role == UserRole.staff).order_by(User.created_at.desc())
    ).all()
    wards = {w.id: f"{w.ward_number} - {w.name}" for w in db.scalars(select(Ward)).all()}

    results = []
    for u in staff_users:
        profile = _ensure_staff_profile(db, u)
        workload = _compute_staff_workload(db, u.id, now)
        results.append(
            StaffMemberResponse(
                user_id=u.id,
                staff_code=profile.staff_code,
                full_name=u.full_name,
                email=u.email,
                phone=u.phone,
                ward_id=profile.ward_id,
                ward_name=wards.get(profile.ward_id) if profile.ward_id else None,
                account_status=u.account_status,
                availability=profile.availability,
                created_at=u.created_at,
                workload=workload,
            )
        )
    db.commit()
    return results


@router.post("/staff", response_model=StaffMemberResponse, status_code=status.HTTP_201_CREATED)
def create_staff_account(
    payload: StaffCreateRequest,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> StaffMemberResponse:
    email = str(payload.email).strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    ward_name = None
    if payload.ward_id:
        ward = db.scalar(select(Ward).where(Ward.id == payload.ward_id))
        if ward is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ward not found.")
        ward_name = f"{ward.ward_number} - {ward.name}"

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role=UserRole.staff,
        account_status=AccountStatus.active,
    )
    db.add(user)
    db.flush()

    profile = StaffProfile(
        user_id=user.id,
        staff_code=_next_staff_code(db),
        ward_id=payload.ward_id,
        availability=payload.availability,
    )
    db.add(profile)
    db.commit()
    db.refresh(user)
    db.refresh(profile)

    return StaffMemberResponse(
        user_id=user.id,
        staff_code=profile.staff_code,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        ward_id=profile.ward_id,
        ward_name=ward_name,
        account_status=user.account_status,
        availability=profile.availability,
        created_at=user.created_at,
        workload=StaffWorkloadSummary(),
    )


@router.patch("/staff/{user_id}", response_model=StaffMemberResponse)
def update_staff_member(
    user_id: str,
    payload: StaffUpdateRequest,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> StaffMemberResponse:
    user = db.scalar(
        select(User).where(User.id == user_id, User.role == UserRole.staff)
    )
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff member not found.")

    profile = _ensure_staff_profile(db, user)
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip()
    if payload.account_status is not None:
        user.account_status = payload.account_status
    if payload.ward_id is not None:
        if payload.ward_id == "":
            profile.ward_id = None
        else:
            ward = db.scalar(select(Ward).where(Ward.id == payload.ward_id))
            if ward is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ward not found.")
            profile.ward_id = ward.id
    if payload.availability is not None:
        profile.availability = payload.availability

    db.commit()
    db.refresh(user)
    db.refresh(profile)

    ward = (
        db.scalar(select(Ward).where(Ward.id == profile.ward_id))
        if profile.ward_id
        else None
    )
    return StaffMemberResponse(
        user_id=user.id,
        staff_code=profile.staff_code,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        ward_id=profile.ward_id,
        ward_name=f"{ward.ward_number} - {ward.name}" if ward else None,
        account_status=user.account_status,
        availability=profile.availability,
        created_at=user.created_at,
        workload=_compute_staff_workload(db, user.id, datetime.now(timezone.utc)),
    )


# ==============================================================================
# WARD MANAGEMENT
# ==============================================================================

def _build_ward_response(db: Session, ward: Ward) -> WardResponse:
    complaints = db.scalars(
        select(Complaint).where(
            or_(
                Complaint.ward_id == ward.id,
                Complaint.ward == ward.ward_number,
                Complaint.ward == ward.name,
            )
        )
    ).all()
    total = len(complaints)
    pending = sum(
        1 for c in complaints if c.status in (ComplaintStatus.pending, ComplaintStatus.under_review)
    )
    in_prog = sum(
        1
        for c in complaints
        if c.status in (ComplaintStatus.assigned, ComplaintStatus.accepted, ComplaintStatus.in_progress, ComplaintStatus.resolution_submitted)
    )
    resolved = sum(1 for c in complaints if c.status == ComplaintStatus.resolved)
    staff_count = (
        db.scalar(
            select(func.count())
            .select_from(StaffProfile)
            .where(StaffProfile.ward_id == ward.id)
        )
        or 0
    )
    return WardResponse(
        id=ward.id,
        ward_number=ward.ward_number,
        name=ward.name,
        city=ward.city,
        description=ward.description,
        boundary_geojson=ward.boundary_geojson,
        is_active=ward.is_active,
        created_at=ward.created_at,
        updated_at=ward.updated_at,
        total_complaints=total,
        pending_complaints=pending,
        in_progress_complaints=in_prog,
        resolved_complaints=resolved,
        resolution_rate=round((resolved / total) * 100.0, 1) if total > 0 else 0.0,
        assigned_staff_count=staff_count,
    )


@router.get("/wards", response_model=list[WardResponse])
def list_wards(
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> list[WardResponse]:
    wards = db.scalars(select(Ward).order_by(Ward.ward_number.asc())).all()
    return [_build_ward_response(db, w) for w in wards]


@router.post("/wards", response_model=WardResponse, status_code=status.HTTP_201_CREATED)
def create_ward(
    payload: WardCreateRequest,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> WardResponse:
    if (
        db.scalar(select(Ward).where(Ward.ward_number == payload.ward_number.strip()))
        is not None
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A ward with this ward number already exists.",
        )
    if payload.boundary_geojson:
        try:
            json.loads(payload.boundary_geojson)
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Boundary GeoJSON must be valid JSON.",
            ) from exc

    ward = Ward(
        ward_number=payload.ward_number.strip(),
        name=payload.name.strip(),
        city=payload.city.strip(),
        description=payload.description.strip() if payload.description else None,
        boundary_geojson=payload.boundary_geojson,
        is_active=payload.is_active,
    )
    db.add(ward)
    db.commit()
    db.refresh(ward)
    return _build_ward_response(db, ward)


@router.patch("/wards/{ward_id}", response_model=WardResponse)
def update_ward(
    ward_id: str,
    payload: WardUpdateRequest,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> WardResponse:
    ward = db.scalar(select(Ward).where(Ward.id == ward_id))
    if ward is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ward not found.")
    if payload.ward_number is not None:
        ward.ward_number = payload.ward_number.strip()
    if payload.name is not None:
        ward.name = payload.name.strip()
    if payload.city is not None:
        ward.city = payload.city.strip()
    if payload.description is not None:
        ward.description = payload.description.strip()
    if payload.boundary_geojson is not None:
        if payload.boundary_geojson.strip():
            try:
                json.loads(payload.boundary_geojson)
            except json.JSONDecodeError as exc:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Boundary GeoJSON must be valid JSON.",
                ) from exc
            ward.boundary_geojson = payload.boundary_geojson
        else:
            ward.boundary_geojson = None
    if payload.is_active is not None:
        ward.is_active = payload.is_active

    db.commit()
    db.refresh(ward)
    return _build_ward_response(db, ward)


# ==============================================================================
# ASSIGNMENTS
# ==============================================================================

def _serialize_assignment(
    a: Assignment,
    c: Optional[Complaint],
    staff_name: Optional[str],
    now: datetime,
) -> AssignmentResponse:
    dl = _dt_utc(a.deadline)
    is_overdue = bool(
        dl and dl < now and a.status not in (AssignmentStatus.completed, AssignmentStatus.reassigned)
    )
    return AssignmentResponse(
        id=a.id,
        complaint_id=a.complaint_id,
        complaint_number=c.complaint_number if c else None,
        complaint_title=c.title if c else None,
        complaint_ward=c.ward if c else None,
        complaint_category=c.category if c else None,
        staff_id=a.staff_id,
        staff_name=staff_name,
        assigned_by=a.assigned_by,
        deadline=dl,
        priority=a.priority,
        instructions=a.instructions,
        status=a.status,
        unable_reason=a.unable_reason,
        reassignment_requested=a.reassignment_requested,
        is_overdue=is_overdue,
        created_at=a.created_at,
        updated_at=a.updated_at,
    )


@router.get("/assignments", response_model=list[AssignmentResponse])
def list_assignments(
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> list[AssignmentResponse]:
    now = datetime.now(timezone.utc)
    rows = db.scalars(select(Assignment).order_by(Assignment.created_at.desc())).all()
    complaints = {c.id: c for c in db.scalars(select(Complaint)).all()}
    staff = {u.id: u.full_name for u in db.scalars(select(User).where(User.role == UserRole.staff)).all()}
    return [
        _serialize_assignment(a, complaints.get(a.complaint_id), staff.get(a.staff_id), now)
        for a in rows
    ]


@router.post("/assignments", status_code=status.HTTP_201_CREATED)
def create_assignment(
    payload: AssignmentCreateRequest,
    current_admin: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    complaint = db.scalar(select(Complaint).where(Complaint.id == payload.complaint_id))
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    staff = db.scalar(
        select(User).where(User.id == payload.staff_id, User.role == UserRole.staff)
    )
    if staff is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff member not found.")
    if staff.account_status != AccountStatus.active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign tasks to an inactive or pending-approval staff account.",
        )

    now = datetime.now(timezone.utc)
    workload = _compute_staff_workload(db, staff.id, now)
    workload_warning = (
        f"Warning: {staff.full_name} currently has {workload.active_tasks + workload.pending_tasks} active/pending tasks."
        if (workload.active_tasks + workload.pending_tasks) >= 5
        else None
    )

    previous_staff_id = complaint.assigned_staff_id
    # Mark any previous open assignment as reassigned
    prev_assignments = db.scalars(
        select(Assignment).where(
            Assignment.complaint_id == complaint.id,
            Assignment.status.in_(
                [AssignmentStatus.assigned, AssignmentStatus.accepted, AssignmentStatus.in_progress, AssignmentStatus.unable_to_resolve]
            ),
        )
    ).all()
    for pa in prev_assignments:
        pa.status = AssignmentStatus.reassigned

    chosen_priority = payload.priority or complaint.priority
    complaint.assigned_staff_id = staff.id
    complaint.priority = chosen_priority

    assignment = Assignment(
        complaint_id=complaint.id,
        staff_id=staff.id,
        assigned_by=current_admin.id,
        deadline=payload.deadline,
        priority=chosen_priority,
        instructions=payload.instructions.strip() if payload.instructions else None,
        status=AssignmentStatus.assigned,
    )
    db.add(assignment)
    db.flush()

    db.add(
        AssignmentHistory(
            assignment_id=assignment.id,
            previous_staff_id=previous_staff_id,
            new_staff_id=staff.id,
            changed_by=current_admin.id,
            reason=payload.instructions or "Assigned by administrator.",
        )
    )

    transition_complaint_status(
        db,
        complaint=complaint,
        new_status=ComplaintStatus.assigned,
        actor_id=current_admin.id,
        notes=f"Assigned to {staff.full_name}.",
        enforce_admin_rules=False,
    )

    create_notification(
        db,
        user_id=staff.id,
        title="New Task Assigned",
        message=f"You have been assigned {complaint.complaint_number}: {complaint.title} ({complaint.ward}).",
        category="assignment",
        related_complaint_id=complaint.id,
    )
    create_notification(
        db,
        user_id=complaint.citizen_id,
        title="Complaint Assigned",
        message=f"Your complaint {complaint.complaint_number} has been assigned to a sanitation team.",
        category="status_update",
        related_complaint_id=complaint.id,
    )

    db.commit()
    db.refresh(assignment)

    return {
        "message": "Staff assigned successfully.",
        "workload_warning": workload_warning,
        "assignment": _serialize_assignment(assignment, complaint, staff.full_name, now),
    }


@router.patch("/assignments/{assignment_id}")
def reassign_task(
    assignment_id: str,
    payload: AssignmentReassignRequest,
    current_admin: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    assignment = db.scalar(select(Assignment).where(Assignment.id == assignment_id))
    if assignment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found.")

    new_staff = db.scalar(
        select(User).where(User.id == payload.staff_id, User.role == UserRole.staff)
    )
    if new_staff is None or new_staff.account_status != AccountStatus.active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Target staff member must be an active staff account.",
        )

    complaint = db.scalar(select(Complaint).where(Complaint.id == assignment.complaint_id))
    prev_staff_id = assignment.staff_id
    assignment.staff_id = new_staff.id
    assignment.status = AssignmentStatus.assigned
    assignment.reassignment_requested = False
    if payload.deadline is not None:
        assignment.deadline = payload.deadline
    if payload.priority is not None:
        assignment.priority = payload.priority
        if complaint:
            complaint.priority = payload.priority
    if payload.instructions is not None:
        assignment.instructions = payload.instructions.strip()

    if complaint:
        complaint.assigned_staff_id = new_staff.id
        transition_complaint_status(
            db,
            complaint=complaint,
            new_status=ComplaintStatus.assigned,
            actor_id=current_admin.id,
            notes=f"Reassigned to {new_staff.full_name}. {payload.reason or ''}".strip(),
            enforce_admin_rules=False,
        )

    db.add(
        AssignmentHistory(
            assignment_id=assignment.id,
            previous_staff_id=prev_staff_id,
            new_staff_id=new_staff.id,
            changed_by=current_admin.id,
            reason=payload.reason or "Reassigned by administrator.",
        )
    )
    create_notification(
        db,
        user_id=new_staff.id,
        title="Task Reassigned to You",
        message=f"You have been assigned {complaint.complaint_number if complaint else assignment.complaint_id}.",
        category="reassignment",
        related_complaint_id=assignment.complaint_id,
    )
    db.commit()
    db.refresh(assignment)
    return {
        "message": "Assignment updated.",
        "assignment": _serialize_assignment(
            assignment, complaint, new_staff.full_name, datetime.now(timezone.utc)
        ),
    }


@router.get("/assignments/{assignment_id}/history", response_model=list[AssignmentHistoryResponse])
def get_assignment_history(
    assignment_id: str,
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> list[AssignmentHistoryResponse]:
    rows = db.scalars(
        select(AssignmentHistory)
        .where(AssignmentHistory.assignment_id == assignment_id)
        .order_by(AssignmentHistory.created_at.asc())
    ).all()
    return [AssignmentHistoryResponse.model_validate(r) for r in rows]


# ==============================================================================
# MAP ENDPOINTS
# ==============================================================================

@router.get("/map/complaints")
def get_map_complaints(
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    priority: Optional[ComplaintPriority] = Query(default=None),
    search: Optional[str] = Query(default=None),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    conditions = []
    if status_filter is not None:
        conditions.append(Complaint.status == status_filter)
    if category:
        conditions.append(Complaint.category == category)
    if ward:
        conditions.append(Complaint.ward.ilike(f"%{ward.strip()}%"))
    if priority is not None:
        conditions.append(Complaint.priority == priority)
    if search:
        term = f"%{search.strip()}%"
        conditions.append(
            or_(Complaint.complaint_number.ilike(term), Complaint.title.ilike(term))
        )

    rows = db.scalars(
        select(Complaint).where(*conditions).order_by(Complaint.created_at.desc())
    ).all()

    mappable = []
    missing_coordinates = []
    for c in rows:
        item = {
            "id": c.id,
            "complaint_number": c.complaint_number,
            "title": c.title,
            "category": c.category,
            "status": c.status.value,
            "priority": c.priority.value,
            "ward": c.ward,
            "city": c.city,
            "address": c.address,
            "latitude": c.latitude,
            "longitude": c.longitude,
        }
        if c.latitude is not None and c.longitude is not None:
            mappable.append(item)
        else:
            missing_coordinates.append(item)

    wards_with_boundaries = [
        {
            "id": w.id,
            "ward_number": w.ward_number,
            "name": w.name,
            "boundary_geojson": w.boundary_geojson,
        }
        for w in db.scalars(select(Ward).where(Ward.is_active.is_(True))).all()
        if w.boundary_geojson
    ]

    return {
        "mappable": mappable,
        "missing_coordinates": missing_coordinates,
        "ward_boundaries": wards_with_boundaries,
    }


@router.patch("/complaints/{complaint_id}/location")
def update_complaint_coordinates(
    complaint_id: str,
    latitude: float = Query(..., ge=-90.0, le=90.0),
    longitude: float = Query(..., ge=-180.0, le=180.0),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    c = db.scalar(select(Complaint).where(Complaint.id == complaint_id))
    if c is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    c.latitude = latitude
    c.longitude = longitude
    db.commit()
    return {"message": "Coordinates updated.", "latitude": latitude, "longitude": longitude}
