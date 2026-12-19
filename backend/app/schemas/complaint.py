from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict

from app.models.complaint import ComplaintPriority, ComplaintStatus


COMPLAINT_CATEGORIES = [
    "Garbage Overflow",
    "Illegal Dumping",
    "Missed Collection",
    "Roadside Waste",
    "Plastic Waste",
    "Organic Waste",
    "Construction Waste",
    "Electronic Waste",
    "Other",
]


class ComplaintHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    complaint_id: str
    previous_status: Optional[str] = None
    new_status: str
    updated_by: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime


class AssignedStaffSummary(BaseModel):
    id: str
    full_name: str
    phone: str


class ComplaintResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    complaint_number: str
    citizen_id: str
    assigned_staff_id: Optional[str] = None
    title: str
    description: str
    category: str
    status: ComplaintStatus
    priority: ComplaintPriority
    quantity_estimate: Optional[str] = None
    address: str
    city: str
    ward: str
    landmark: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_path: Optional[str] = None
    resolution_notes: Optional[str] = None
    resolution_image_path: Optional[str] = None
    ai_predicted_category: Optional[str] = None
    ai_confidence: Optional[float] = None
    created_at: datetime
    updated_at: datetime


class ComplaintDetailResponse(ComplaintResponse):
    assigned_staff: Optional[AssignedStaffSummary] = None
    history: list[ComplaintHistoryResponse] = []


class PaginatedComplaintsResponse(BaseModel):
    items: list[ComplaintResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CitizenDashboardResponse(BaseModel):
    role: str
    phase: str
    user_name: str
    stats: dict[str, int]
    recent_reports: list[ComplaintResponse]
    recent_activity: list[ComplaintHistoryResponse]
