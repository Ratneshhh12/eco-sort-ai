from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.ai_classifier import WASTE_CATEGORIES


class AIClassifyResponse(BaseModel):
    id: str
    image_path: str
    predicted_category: str
    confidence: float
    confidence_tier: str
    model_version: str
    is_demo_mode: bool
    mode_notice: str
    handling_instructions: str
    recycling_recommendation: str
    hazard_warning: Optional[str] = None
    created_at: datetime


class AIFeedbackRequest(BaseModel):
    classification_id: str
    corrected_category: str
    feedback_notes: Optional[str] = Field(default=None, max_length=300)

    @field_validator("corrected_category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        if v not in WASTE_CATEGORIES:
            raise ValueError(f"Unsupported category. Choose one of: {', '.join(WASTE_CATEGORIES)}")
        return v


class AIFeedbackResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    predicted_category: str
    user_correction: str
    feedback_notes: Optional[str] = None
    message: str
