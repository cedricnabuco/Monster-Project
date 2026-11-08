"""Gamification endpoint (Onda 7)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import gamification as gamification_engine
from app import schemas
from app.database import get_db

router = APIRouter(prefix="/gamification", tags=["gamification"])


@router.get("", response_model=schemas.GamificationOut)
def gamification(db: Session = Depends(get_db)) -> schemas.GamificationOut:
    return schemas.GamificationOut(
        badges=gamification_engine.evaluate_gamification(db)
    )
