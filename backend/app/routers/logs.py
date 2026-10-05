"""Daily consumption log endpoints."""
from __future__ import annotations

from datetime import date

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app import crud, schemas, storage
from app.config import settings
from app.database import get_db

router = APIRouter(prefix="/logs", tags=["logs"])


@router.get("", response_model=list[schemas.ConsumptionLogOut])
def list_logs(
    day: date | None = Query(default=None, description="Filter by a specific day (YYYY-MM-DD)"),
    db: Session = Depends(get_db),
) -> list:
    return crud.list_logs(db, day)


@router.post("", response_model=schemas.ConsumptionLogOut, status_code=status.HTTP_201_CREATED)
def create_log(
    payload: schemas.ConsumptionLogCreate, db: Session = Depends(get_db)
) -> schemas.ConsumptionLogOut:
    if crud.get_monster(db, payload.monster_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    return crud.create_log(db, payload)


@router.post("/{log_id}/photo", response_model=schemas.ConsumptionLogOut)
async def upload_log_photo(
    log_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> schemas.ConsumptionLogOut:
    """Attach a photo to an existing diary entry.

    Stores the image in object storage (or local disk in dev) and saves the
    resulting public URL on the log. Validates content type and size.
    """
    log = crud.get_log(db, log_id)
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")

    content_type = (file.content_type or "").lower()
    if content_type not in storage.ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported image type: {content_type or 'unknown'}",
        )

    data = await file.read()
    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Empty file"
        )
    if len(data) > settings.MAX_UPLOAD_BYTES:
        # 413: newer Starlette renamed the constant; fall back for older versions.
        too_large = getattr(
            status, "HTTP_413_CONTENT_TOO_LARGE", status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
        )
        raise HTTPException(
            status_code=too_large,
            detail=f"File too large (max {settings.MAX_UPLOAD_BYTES} bytes)",
        )

    photo_url = storage.save_image(data, content_type, prefix="diary")
    return crud.set_log_photo(db, log, photo_url)
