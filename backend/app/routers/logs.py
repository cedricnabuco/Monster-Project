"""Daily consumption log endpoints."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app import crud, schemas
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
