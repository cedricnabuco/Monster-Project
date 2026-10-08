"""Statistics and streak endpoints."""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import crud, schemas
from app.database import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/summary", response_model=schemas.StatsSummary)
def summary(db: Session = Depends(get_db)) -> schemas.StatsSummary:
    return crud.stats_summary(db)


@router.get("/by-monster", response_model=list[schemas.ConsumptionByMonster])
def by_monster(db: Session = Depends(get_db)) -> list:
    return crud.consumption_by_monster(db)


@router.get("/over-time", response_model=list[schemas.ConsumptionOverTime])
def over_time(db: Session = Depends(get_db)) -> list:
    return crud.consumption_over_time(db)


@router.get("/caffeine", response_model=list[schemas.CaffeineByPeriod])
def caffeine(db: Session = Depends(get_db)) -> list:
    return crud.caffeine_by_period(db)


@router.get("/by-week", response_model=list[schemas.ConsumptionByWeek])
def by_week(db: Session = Depends(get_db)) -> list:
    try:
        return crud.consumption_by_week(db)
    except SQLAlchemyError:
        logger.exception("Failed to compute weekly consumption statistics")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not compute weekly statistics.",
        )


@router.get("/streaks", response_model=schemas.StreakInfo)
def streaks(db: Session = Depends(get_db)) -> schemas.StreakInfo:
    return crud.streaks(db)
