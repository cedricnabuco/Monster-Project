"""Backup endpoints: push the full data bundle to Google Drive."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import crud, gdrive
from app.config import settings
from app.database import get_db

router = APIRouter(prefix="/backup", tags=["backup"])


class BackupStatus(BaseModel):
    configured: bool
    interval_hours: int


class BackupResult(BaseModel):
    filename: str
    file_id: str
    uploaded_at: datetime


def _backup_filename(now: datetime | None = None) -> str:
    now = now or datetime.now(timezone.utc)
    return f"monster-backup-{now:%Y-%m-%d-%H%M%S}.json"


@router.get("/status", response_model=BackupStatus)
def backup_status() -> BackupStatus:
    """Tells the frontend whether the "backup now" button should be enabled."""
    return BackupStatus(
        configured=settings.gdrive_enabled,
        interval_hours=settings.BACKUP_INTERVAL_HOURS,
    )


@router.post("/run", response_model=BackupResult)
def run_backup(db: Session = Depends(get_db)) -> BackupResult:
    """Generate the export bundle and upload it to Google Drive."""
    if not settings.gdrive_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Drive backup is not configured on the server.",
        )
    bundle = crud.build_export_bundle(db)
    payload = bundle.model_dump_json(indent=2)
    filename = _backup_filename()
    try:
        file_id = gdrive.upload_json(filename, payload)
    except gdrive.GDriveError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Backup to Google Drive failed: {exc}",
        ) from exc
    return BackupResult(
        filename=filename,
        file_id=file_id,
        uploaded_at=datetime.now(timezone.utc),
    )
