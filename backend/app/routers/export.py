"""Data export endpoints (full backup bundle)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.database import get_db

router = APIRouter(prefix="/export", tags=["export"])


@router.get("/json", response_model=schemas.ExportBundle)
def export_json(db: Session = Depends(get_db)) -> schemas.ExportBundle:
    return schemas.ExportBundle(
        exported_at=datetime.now(timezone.utc),
        monsters=crud.list_monsters(db),
        reviews=crud.all_reviews(db),
        logs=crud.all_logs(db),
    )
