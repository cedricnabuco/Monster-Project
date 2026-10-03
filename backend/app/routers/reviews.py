"""Per-monster review endpoints (1:1 upsert)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.database import get_db

router = APIRouter(prefix="/monsters/{monster_id}/review", tags=["reviews"])


@router.get("", response_model=schemas.ReviewOut)
def get_review(monster_id: int, db: Session = Depends(get_db)) -> schemas.ReviewOut:
    if crud.get_monster(db, monster_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    review = crud.get_review(db, monster_id)
    if review is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    return review


@router.put("", response_model=schemas.ReviewOut)
def upsert_review(
    monster_id: int, payload: schemas.ReviewUpsert, db: Session = Depends(get_db)
) -> schemas.ReviewOut:
    if crud.get_monster(db, monster_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    return crud.upsert_review(db, monster_id, payload)
