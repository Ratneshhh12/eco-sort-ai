from datetime import datetime, timezone
import math
from typing import Optional
import uuid

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import get_current_user, require_roles
from app.models.complaint import (
    Complaint,
    ComplaintHistory,
    ComplaintPriority,
    ComplaintStatus,
)
from app.models.user import User, UserRole
from app.schemas.complaint import (
    AssignedStaffSummary,
    COMPLAINT_CATEGORIES,
    ComplaintDetailResponse,
    ComplaintHistoryResponse,
    ComplaintResponse,
    PaginatedComplaintsResponse,
)
from app.services.file_storage import resolve_upload_path, validate_and_save_image
from app.services.notifications import notify_admins

router = APIRouter(tags=["Complaints"])


def _generate_complaint_number() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    rand_part = uuid.uuid4().hex[:6].upper()
    return f"ECO-{date_part}-{rand_part}"


def _find_complaint_with_auth(
    db: Session,
    complaint_id: str,
    current_user: User,
) -> Complaint:
    complaint = db.scalar(
        select(Complaint).where(
            or_(
                Complaint.id == complaint_id,
                Complaint.complaint_number == complaint_id,
            )
        )
    )
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    if current_user.role == UserRole.citizen and complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this complaint.",
        )

    if (
        current_user.role == UserRole.staff
        and complaint.assigned_staff_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not assigned to this complaint.",
        )

    return complaint


@router.post(
    "/complaints",
    response_model=ComplaintResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_complaint(
    title: str = Form(..., min_length=4, max_length=160),
    description: str = Form(..., min_length=10, max_length=2000),
    category: str = Form(...),
    priority: ComplaintPriority = Form(ComplaintPriority.medium),
    quantity_estimate: Optional[str] = Form(default=None, max_length=80),
    address: str = Form(..., min_length=4, max_length=255),
    city: str = Form(..., min_length=2, max_length=100),
    ward: str = Form(..., min_length=1, max_length=80),
    landmark: Optional[str] = Form(default=None, max_length=160),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    ai_predicted_category: Optional[str] = Form(default=None, max_length=80),
    ai_confidence: Optional[float] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(require_roles(UserRole.citizen)),
    db: Session = Depends(get_db),
) -> ComplaintResponse:
    if category not in COMPLAINT_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid waste category. Allowed: {', '.join(COMPLAINT_CATEGORIES)}",
        )

    if latitude is not None and not (-90.0 <= latitude <= 90.0):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Latitude must be between -90 and 90.",
        )
    if longitude is not None and not (-180.0 <= longitude <= 180.0):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Longitude must be between -180 and 180.",
        )

    saved_image_path: Optional[str] = None
    if image is not None and image.filename:
        saved_image_path, _ = await validate_and_save_image(image, "complaints")

    complaint = Complaint(
        complaint_number=_generate_complaint_number(),
        citizen_id=current_user.id,
        title=title.strip(),
        description=description.strip(),
        category=category,
        status=ComplaintStatus.pending,
        priority=priority,
        quantity_estimate=quantity_estimate.strip() if quantity_estimate else None,
        address=address.strip(),
        city=city.strip(),
        ward=ward.strip(),
        landmark=landmark.strip() if landmark else None,
        latitude=latitude,
        longitude=longitude,
        image_path=saved_image_path,
        ai_predicted_category=ai_predicted_category,
        ai_confidence=ai_confidence,
    )
    db.add(complaint)
    db.flush()

    initial_history = ComplaintHistory(
        complaint_id=complaint.id,
        previous_status=None,
        new_status=ComplaintStatus.pending.value,
        updated_by=current_user.id,
        notes="Complaint submitted by citizen.",
    )
    db.add(initial_history)
    is_urgent = priority in (ComplaintPriority.high, ComplaintPriority.critical)
    notify_admins(
        db,
        title="Urgent Complaint Submitted" if is_urgent else "New Waste Complaint",
        message=f"{complaint.complaint_number}: {complaint.title} ({complaint.ward}, {complaint.city})",
        category="urgent_complaint" if is_urgent else "new_complaint",
        related_complaint_id=complaint.id,
    )
    db.commit()
    db.refresh(complaint)

    return ComplaintResponse.model_validate(complaint)


@router.get("/complaints/my", response_model=PaginatedComplaintsResponse)
def list_my_complaints(
    search: Optional[str] = Query(default=None, max_length=100),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None, max_length=80),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    current_user: User = Depends(require_roles(UserRole.citizen)),
    db: Session = Depends(get_db),
) -> PaginatedComplaintsResponse:
    conditions = [Complaint.citizen_id == current_user.id]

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

    if date_from:
        try:
            dt_from = datetime.fromisoformat(date_from)
            conditions.append(Complaint.created_at >= dt_from)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Invalid date_from format. Use ISO date (YYYY-MM-DD).",
            )

    if date_to:
        try:
            dt_to = datetime.fromisoformat(f"{date_to}T23:59:59")
            conditions.append(Complaint.created_at <= dt_to)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Invalid date_to format. Use ISO date (YYYY-MM-DD).",
            )

    total = db.scalar(select(func.count()).select_from(Complaint).where(*conditions)) or 0
    total_pages = max(1, math.ceil(total / page_size))

    rows = db.scalars(
        select(Complaint)
        .where(*conditions)
        .order_by(Complaint.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedComplaintsResponse(
        items=[ComplaintResponse.model_validate(r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/complaints/{complaint_id}", response_model=ComplaintDetailResponse)
def get_complaint_detail(
    complaint_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintDetailResponse:
    complaint = _find_complaint_with_auth(db, complaint_id, current_user)
    history_rows = db.scalars(
        select(ComplaintHistory)
        .where(ComplaintHistory.complaint_id == complaint.id)
        .order_by(ComplaintHistory.created_at.asc())
    ).all()

    staff_summary: Optional[AssignedStaffSummary] = None
    if complaint.assigned_staff_id:
        staff_user = db.scalar(select(User).where(User.id == complaint.assigned_staff_id))
        if staff_user:
            staff_summary = AssignedStaffSummary(
                id=staff_user.id,
                full_name=staff_user.full_name,
                phone=staff_user.phone,
            )

    base = ComplaintResponse.model_validate(complaint).model_dump()
    return ComplaintDetailResponse(
        **base,
        assigned_staff=staff_summary,
        history=[ComplaintHistoryResponse.model_validate(h) for h in history_rows],
    )


@router.get(
    "/complaints/{complaint_id}/history",
    response_model=list[ComplaintHistoryResponse],
)
def get_complaint_history(
    complaint_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ComplaintHistoryResponse]:
    complaint = _find_complaint_with_auth(db, complaint_id, current_user)
    rows = db.scalars(
        select(ComplaintHistory)
        .where(ComplaintHistory.complaint_id == complaint.id)
        .order_by(ComplaintHistory.created_at.asc())
    ).all()
    return [ComplaintHistoryResponse.model_validate(h) for h in rows]


@router.get("/uploads/{folder}/{filename}")
def get_uploaded_image(
    folder: str,
    filename: str,
    _: User = Depends(get_current_user),
):
    file_path = resolve_upload_path(folder, filename)
    return FileResponse(file_path)
