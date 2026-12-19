from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import get_current_user
from app.models.ai_classification import AIClassification
from app.models.user import User
from app.schemas.ai import AIClassifyResponse, AIFeedbackRequest, AIFeedbackResponse
from app.services.ai_classifier import classify_waste_image
from app.services.file_storage import validate_and_save_image

router = APIRouter(prefix="/ai", tags=["AI Waste Classification"])


@router.post("/classify", response_model=AIClassifyResponse)
async def classify_waste(
    image: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIClassifyResponse:
    if not image.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a waste image to classify.",
        )

    saved_path, raw_bytes = await validate_and_save_image(image, "ai_scans")
    result = classify_waste_image(raw_bytes)

    record = AIClassification(
        user_id=current_user.id,
        image_path=saved_path,
        predicted_category=result.predicted_category,
        confidence=result.confidence,
        model_version=result.model_version,
        is_demo_mode=result.is_demo_mode,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return AIClassifyResponse(
        id=record.id,
        image_path=record.image_path,
        predicted_category=record.predicted_category,
        confidence=record.confidence,
        confidence_tier=result.confidence_tier,
        model_version=record.model_version,
        is_demo_mode=record.is_demo_mode,
        mode_notice=result.mode_notice,
        handling_instructions=result.handling_instructions,
        recycling_recommendation=result.recycling_recommendation,
        hazard_warning=result.hazard_warning,
        created_at=record.created_at,
    )


@router.post("/feedback", response_model=AIFeedbackResponse)
def submit_ai_feedback(
    payload: AIFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIFeedbackResponse:
    record = db.scalar(
        select(AIClassification).where(AIClassification.id == payload.classification_id)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI classification record not found.",
        )
    if record.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to submit feedback on this classification.",
        )

    record.user_correction = payload.corrected_category
    record.feedback_notes = payload.feedback_notes
    db.commit()
    db.refresh(record)

    return AIFeedbackResponse(
        id=record.id,
        predicted_category=record.predicted_category,
        user_correction=record.user_correction or payload.corrected_category,
        feedback_notes=record.feedback_notes,
        message="Thank you. Your category correction has been recorded.",
    )
