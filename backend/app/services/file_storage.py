from io import BytesIO
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.core.config import settings

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
FORMAT_TO_EXT = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}
ALLOWED_FOLDERS = {"complaints", "ai_scans", "resolutions"}


async def validate_and_save_image(
    upload: UploadFile,
    folder: str,
) -> tuple[str, bytes]:
    """Validate an uploaded image (extension, MIME, size, Pillow decode) and save safely."""
    if folder not in ALLOWED_FOLDERS:
        raise ValueError(f"Unsupported upload folder: {folder}")

    original_name = upload.filename or ""
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Allowed formats: JPG, JPEG, PNG, WebP.",
        )

    if upload.content_type and upload.content_type.lower() not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image MIME type. Allowed types: image/jpeg, image/png, image/webp.",
        )

    raw_bytes = await upload.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(raw_bytes) > settings.MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Image exceeds the maximum allowed size of 10 MB.",
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid or readable image.",
        ) from exc

    if img_format not in FORMAT_TO_EXT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image format must be JPEG, PNG, or WebP.",
        )

    safe_filename = f"{uuid.uuid4().hex}{FORMAT_TO_EXT[img_format]}"
    target_dir = Path(settings.UPLOAD_DIR) / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / safe_filename
    target_path.write_bytes(raw_bytes)

    return f"{folder}/{safe_filename}", raw_bytes


def resolve_upload_path(folder: str, filename: str) -> Path:
    """Resolve an uploaded file path safely, preventing directory traversal."""
    if folder not in ALLOWED_FOLDERS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file path.")

    base_dir = (Path(settings.UPLOAD_DIR) / folder).resolve()
    candidate = (base_dir / filename).resolve()
    if candidate.parent != base_dir or not candidate.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")
    return candidate
