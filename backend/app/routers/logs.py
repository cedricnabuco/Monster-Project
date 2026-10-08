"""Daily consumption log endpoints."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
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


@router.patch("/{log_id}", response_model=schemas.ConsumptionLogOut)
def update_log(
    log_id: int, payload: schemas.ConsumptionLogUpdate, db: Session = Depends(get_db)
) -> schemas.ConsumptionLogOut:
    log = crud.get_log(db, log_id)
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")
    if payload.monster_id is not None and crud.get_monster(db, payload.monster_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    return crud.update_log(db, log, payload)


@router.delete("/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_log(log_id: int, db: Session = Depends(get_db)) -> Response:
    log = crud.get_log(db, log_id)
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")
    crud.delete_log(db, log)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
