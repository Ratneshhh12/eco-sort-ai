from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import get_current_user
from app.middleware.rate_limit import rate_limit
from app.models.user import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    LogoutResponse,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
    TokenResponse,
)
from app.schemas.user import UserResponse
from app.services.auth_service import (
    authenticate_user,
    complete_password_reset,
    register_user,
    request_password_reset,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("auth_register", max_requests=15, window_seconds=60))],
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> RegisterResponse:
    user, requires_approval = register_user(db, payload)
    message = (
        "Staff account created and marked as pending administrator approval."
        if requires_approval
        else "Citizen account registered successfully. You can now sign in."
    )
    return RegisterResponse(
        message=message,
        requires_approval=requires_approval,
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit("auth_login", max_requests=25, window_seconds=60))],
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user, token, expires_in = authenticate_user(db, payload)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post("/logout", response_model=LogoutResponse)
def logout(current_user: User = Depends(get_current_user)) -> LogoutResponse:
    # Stateless JWT logout: client discards the access token.
    return LogoutResponse(message=f"Signed out {current_user.email} successfully.")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    result = request_password_reset(db, payload.email)
    return ForgotPasswordResponse(**result)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    complete_password_reset(db, payload.token, payload.new_password)
    return MessageResponse(message="Password has been reset successfully. You can now sign in.")
