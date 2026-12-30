"""Statistics and streak endpoints."""
from __future__ import annotations

import logging
from enum import Enum

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import crud, schemas
from app.database import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/stats", tags=["stats"])


class Period(str, Enum):
    """Allowed period selectors. An out-of-enum value yields a 422 from FastAPI."""

    week = "week"
    month = "month"
    d90 = "90d"
    d180 = "180d"
    year = "year"
    all = "all"


# Shared query param: defaults to the full history so callers that omit it keep
# the previous (global) behavior.
PeriodQuery = Query(Period.all, description="Time window for the stats.")


@router.get("/summary", response_model=schemas.StatsSummary)
def summary(
    period: Period = PeriodQuery, db: Session = Depends(get_db)
) -> schemas.StatsSummary:
    return crud.stats_summary(db, period.value)


@router.get("/by-monster", response_model=list[schemas.ConsumptionByMonster])
def by_monster(period: Period = PeriodQuery, db: Session = Depends(get_db)) -> list:
    return crud.consumption_by_monster(db, period.value)


@router.get("/over-time", response_model=list[schemas.ConsumptionOverTime])
def over_time(period: Period = PeriodQuery, db: Session = Depends(get_db)) -> list:
    return crud.consumption_over_time(db, period.value)


@router.get("/caffeine", response_model=list[schemas.CaffeineByPeriod])
def caffeine(period: Period = PeriodQuery, db: Session = Depends(get_db)) -> list:
    return crud.caffeine_by_period(db, period.value)


@router.get("/highlights", response_model=schemas.PeriodHighlights)
def highlights(
    period: Period = PeriodQuery, db: Session = Depends(get_db)
) -> schemas.PeriodHighlights:
    return crud.period_highlights(db, period.value)


@router.get("/heatmap", response_model=list[schemas.HeatmapCell])
def heatmap(period: Period = PeriodQuery, db: Session = Depends(get_db)) -> list:
    return crud.consumption_heatmap(db, period.value)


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


@router.get("/photos", response_model=list[schemas.GalleryPhotoOut])
def photos(db: Session = Depends(get_db)) -> list:
    return crud.list_gallery_photos(db)
