from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.models.user import AccountStatus, UserRole


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str
    phone: str
    role: UserRole
    account_status: AccountStatus
    created_at: datetime
    updated_at: datetime


class AdminUserCreateRequest(BaseModel):
    full_name: str
    email: str
    phone: str
    password: str
    role: UserRole


class UserStatusUpdateRequest(BaseModel):
    account_status: AccountStatus
