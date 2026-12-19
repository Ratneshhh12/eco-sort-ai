from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.complaint import Complaint, ComplaintHistory, ComplaintStatus


ALLOWED_ADMIN_TRANSITIONS: dict[ComplaintStatus, set[ComplaintStatus]] = {
    ComplaintStatus.pending: {
        ComplaintStatus.under_review,
        ComplaintStatus.assigned,
        ComplaintStatus.rejected,
    },
    ComplaintStatus.under_review: {
        ComplaintStatus.assigned,
        ComplaintStatus.rejected,
    },
    ComplaintStatus.assigned: {
        ComplaintStatus.under_review,
        ComplaintStatus.assigned,
        ComplaintStatus.rejected,
    },
    ComplaintStatus.accepted: {
        ComplaintStatus.assigned,
        ComplaintStatus.in_progress,
        ComplaintStatus.rejected,
    },
    ComplaintStatus.in_progress: {
        ComplaintStatus.assigned,
        ComplaintStatus.rejected,
    },
    ComplaintStatus.resolution_submitted: {
        ComplaintStatus.resolved,
        ComplaintStatus.in_progress,
    },
    ComplaintStatus.resolved: {
        ComplaintStatus.reopened,
    },
    ComplaintStatus.rejected: {
        ComplaintStatus.reopened,
        ComplaintStatus.under_review,
    },
    ComplaintStatus.reopened: {
        ComplaintStatus.under_review,
        ComplaintStatus.assigned,
        ComplaintStatus.rejected,
    },
}


def transition_complaint_status(
    db: Session,
    *,
    complaint: Complaint,
    new_status: ComplaintStatus,
    actor_id: str,
    notes: str | None = None,
    enforce_admin_rules: bool = True,
) -> None:
    """Validate and apply a complaint status transition, recording ComplaintHistory."""
    old_status = complaint.status
    if enforce_admin_rules and new_status != old_status:
        allowed = ALLOWED_ADMIN_TRANSITIONS.get(old_status, set())
        if new_status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Invalid status transition from '{old_status.value}' "
                    f"to '{new_status.value}'."
                ),
            )

    complaint.status = new_status
    history = ComplaintHistory(
        complaint_id=complaint.id,
        previous_status=old_status.value,
        new_status=new_status.value,
        updated_by=actor_id,
        notes=notes,
    )
    db.add(history)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
