from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.complaint import ComplaintPriority, ComplaintStatus
from app.models.operations import AssignmentStatus, VerificationStatus
from app.models.user import AccountStatus


class WardCreateRequest(BaseModel):
    ward_number: str = Field(..., min_length=1, max_length=32)
    name: str = Field(..., min_length=2, max_length=120)
    city: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=500)
    boundary_geojson: Optional[str] = None
    is_active: bool = True


class WardUpdateRequest(BaseModel):
    ward_number: Optional[str] = Field(default=None, min_length=1, max_length=32)
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    city: Optional[str] = Field(default=None, min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=500)
    boundary_geojson: Optional[str] = None
    is_active: Optional[bool] = None


class WardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    ward_number: str
    name: str
    city: str
    description: Optional[str] = None
    boundary_geojson: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    total_complaints: int = 0
    pending_complaints: int = 0
    in_progress_complaints: int = 0
    resolved_complaints: int = 0
    resolution_rate: float = 0.0
    assigned_staff_count: int = 0


class StaffCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=30)
    password: str = Field(..., min_length=8, max_length=128)
    ward_id: Optional[str] = None
    availability: str = "available"


class StaffUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=7, max_length=30)
    ward_id: Optional[str] = None
    account_status: Optional[AccountStatus] = None
    availability: Optional[str] = None


class StaffWorkloadSummary(BaseModel):
    total_assigned: int = 0
    pending_tasks: int = 0
    active_tasks: int = 0
    completed_tasks: int = 0
    overdue_tasks: int = 0


class StaffMemberResponse(BaseModel):
    user_id: str
    staff_code: str
    full_name: str
    email: str
    phone: str
    ward_id: Optional[str] = None
    ward_name: Optional[str] = None
    account_status: AccountStatus
    availability: str
    created_at: datetime
    workload: StaffWorkloadSummary


class AssignmentCreateRequest(BaseModel):
    complaint_id: str
    staff_id: str
    deadline: Optional[datetime] = None
    priority: Optional[ComplaintPriority] = None
    instructions: Optional[str] = Field(default=None, max_length=1000)


class AssignmentReassignRequest(BaseModel):
    staff_id: str
    deadline: Optional[datetime] = None
    priority: Optional[ComplaintPriority] = None
    instructions: Optional[str] = Field(default=None, max_length=1000)
    reason: Optional[str] = Field(default=None, max_length=500)


class AssignmentHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    assignment_id: str
    previous_staff_id: Optional[str] = None
    new_staff_id: Optional[str] = None
    changed_by: Optional[str] = None
    reason: Optional[str] = None
    created_at: datetime


class AssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    complaint_id: str
    complaint_number: Optional[str] = None
    complaint_title: Optional[str] = None
    complaint_ward: Optional[str] = None
    complaint_category: Optional[str] = None
    staff_id: str
    staff_name: Optional[str] = None
    assigned_by: Optional[str] = None
    deadline: Optional[datetime] = None
    priority: ComplaintPriority
    instructions: Optional[str] = None
    status: AssignmentStatus
    unable_reason: Optional[str] = None
    reassignment_requested: bool
    is_overdue: bool = False
    created_at: datetime
    updated_at: datetime


class AdminComplaintReviewRequest(BaseModel):
    status: Optional[ComplaintStatus] = None
    priority: Optional[ComplaintPriority] = None
    category: Optional[str] = None
    admin_notes: Optional[str] = Field(default=None, max_length=1000)


class VerifyResolutionRequest(BaseModel):
    decision: str = Field(..., pattern="^(approve|reject|request_evidence)$")
    reason: Optional[str] = Field(default=None, max_length=1000)


class ResolutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    complaint_id: str
    staff_id: Optional[str] = None
    staff_name: Optional[str] = None
    notes: str
    completion_image_path: Optional[str] = None
    submitted_at: datetime
    verification_status: VerificationStatus
    verified_by: Optional[str] = None
    verified_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    message: str
    category: str
    related_complaint_id: Optional[str] = None
    is_read: bool
    created_at: datetime


class StaffUnableRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=500)
    request_reassignment: bool = True
