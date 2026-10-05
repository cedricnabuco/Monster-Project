"""Database access and aggregation functions used by the routers."""
from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app import models, schemas


# ──────────────────────────── Monster ────────────────────────────
def list_monsters(db: Session) -> list[models.Monster]:
    stmt = (
        select(models.Monster)
        .options(selectinload(models.Monster.review))
        .order_by(models.Monster.name)
    )
    return list(db.scalars(stmt).all())


def get_monster(db: Session, monster_id: int) -> models.Monster | None:
    stmt = (
        select(models.Monster)
        .options(selectinload(models.Monster.review))
        .where(models.Monster.id == monster_id)
    )
    return db.scalars(stmt).first()


def create_monster(db: Session, data: schemas.MonsterCreate) -> models.Monster:
    monster = models.Monster(**data.model_dump())
    db.add(monster)
    db.commit()
    db.refresh(monster)
    return monster


def update_monster(
    db: Session, monster: models.Monster, data: schemas.MonsterUpdate
) -> models.Monster:
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(monster, field, value)
    db.commit()
    db.refresh(monster)
    return monster


# ──────────────────────────── Review ────────────────────────────
def get_review(db: Session, monster_id: int) -> models.Review | None:
    stmt = select(models.Review).where(models.Review.monster_id == monster_id)
    return db.scalars(stmt).first()


def upsert_review(
    db: Session, monster_id: int, data: schemas.ReviewUpsert
) -> models.Review:
    review = get_review(db, monster_id)
    if review is None:
        review = models.Review(monster_id=monster_id, **data.model_dump())
        db.add(review)
    else:
        for field, value in data.model_dump().items():
            setattr(review, field, value)
    db.commit()
    db.refresh(review)
    return review


def ranking(db: Session) -> list[models.Monster]:
    """Monsters that were tried, ordered by stars (desc), unrated last."""
    stmt = (
        select(models.Monster)
        .join(models.Review)
        .options(selectinload(models.Monster.review))
        .where((models.Review.tried.is_(True)) | (models.Review.stars.isnot(None)))
        .order_by(
            models.Review.stars.is_(None),
            models.Review.stars.desc(),
            models.Monster.name,
        )
    )
    return list(db.scalars(stmt).all())


# ──────────────────────── Consumption Log ────────────────────────
def create_log(
    db: Session, data: schemas.ConsumptionLogCreate
) -> models.ConsumptionLog:
    payload = data.model_dump(exclude_unset=True)
    if payload.get("consumed_at") is None:
        payload.pop("consumed_at", None)
    log = models.ConsumptionLog(**payload)
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def get_log(db: Session, log_id: int) -> models.ConsumptionLog | None:
    return db.get(models.ConsumptionLog, log_id)


def set_log_photo(
    db: Session, log: models.ConsumptionLog, photo_url: str
) -> models.ConsumptionLog:
    log.photo_url = photo_url
    db.commit()
    db.refresh(log)
    return log


def list_logs(
    db: Session, day: date | None = None
) -> list[models.ConsumptionLog]:
    stmt = select(models.ConsumptionLog)
    if day is not None:
        stmt = stmt.where(func.date(models.ConsumptionLog.consumed_at) == day.isoformat())
    stmt = stmt.order_by(models.ConsumptionLog.consumed_at.desc())
    return list(db.scalars(stmt).all())


def all_logs(db: Session) -> list[models.ConsumptionLog]:
    stmt = select(models.ConsumptionLog).order_by(
        models.ConsumptionLog.consumed_at.desc()
    )
    return list(db.scalars(stmt).all())


def all_reviews(db: Session) -> list[models.Review]:
    stmt = select(models.Review).order_by(models.Review.monster_id)
    return list(db.scalars(stmt).all())


def build_export_bundle(db: Session) -> schemas.ExportBundle:
    """Full backup bundle: catalog + reviews + logs. Shared by /export and backup."""
    return schemas.ExportBundle(
        exported_at=datetime.now(timezone.utc),
        monsters=list_monsters(db),
        reviews=all_reviews(db),
        logs=all_logs(db),
    )


# ──────────────────────────── Stats ────────────────────────────
def stats_summary(db: Session) -> schemas.StatsSummary:
    total_monsters = db.scalar(select(func.count(models.Monster.id))) or 0
    total_tried = (
        db.scalar(
            select(func.count(models.Review.id)).where(models.Review.tried.is_(True))
        )
        or 0
    )
    total_consumptions = db.scalar(select(func.count(models.ConsumptionLog.id))) or 0

    total_caffeine = (
        db.scalar(
            select(func.coalesce(func.sum(models.Monster.caffeine_mg), 0))
            .select_from(models.ConsumptionLog)
            .join(models.Monster, models.Monster.id == models.ConsumptionLog.monster_id)
        )
        or 0
    )

    average_stars = db.scalar(
        select(func.avg(models.Review.stars)).where(models.Review.stars.isnot(None))
    )

    fav_row = db.execute(
        select(
            models.Monster.id,
            models.Monster.name,
            func.count(models.ConsumptionLog.id).label("cnt"),
        )
        .join(models.ConsumptionLog, models.ConsumptionLog.monster_id == models.Monster.id)
        .group_by(models.Monster.id)
        .order_by(func.count(models.ConsumptionLog.id).desc(), models.Monster.name)
    ).first()

    return schemas.StatsSummary(
        total_monsters=total_monsters,
        total_tried=total_tried,
        total_consumptions=total_consumptions,
        total_caffeine_mg=int(total_caffeine),
        average_stars=round(float(average_stars), 2) if average_stars is not None else None,
        favorite_monster_id=fav_row.id if fav_row else None,
        favorite_monster_name=fav_row.name if fav_row else None,
    )


def consumption_by_monster(db: Session) -> list[schemas.ConsumptionByMonster]:
    rows = db.execute(
        select(
            models.Monster.id,
            models.Monster.name,
            func.count(models.ConsumptionLog.id).label("cnt"),
        )
        .join(models.ConsumptionLog, models.ConsumptionLog.monster_id == models.Monster.id)
        .group_by(models.Monster.id)
        .order_by(func.count(models.ConsumptionLog.id).desc(), models.Monster.name)
    ).all()
    return [
        schemas.ConsumptionByMonster(monster_id=r.id, monster_name=r.name, count=r.cnt)
        for r in rows
    ]


def consumption_over_time(db: Session) -> list[schemas.ConsumptionOverTime]:
    day_col = func.date(models.ConsumptionLog.consumed_at)
    rows = db.execute(
        select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
        .group_by(day_col)
        .order_by(day_col)
    ).all()
    return [
        schemas.ConsumptionOverTime(day=_as_date(r.day), count=r.cnt) for r in rows
    ]


def caffeine_by_period(db: Session) -> list[schemas.CaffeineByPeriod]:
    day_col = func.date(models.ConsumptionLog.consumed_at)
    rows = db.execute(
        select(
            day_col.label("day"),
            func.coalesce(func.sum(models.Monster.caffeine_mg), 0).label("caffeine"),
        )
        .join(models.Monster, models.Monster.id == models.ConsumptionLog.monster_id)
        .group_by(day_col)
        .order_by(day_col)
    ).all()
    return [
        schemas.CaffeineByPeriod(day=_as_date(r.day), caffeine_mg=int(r.caffeine))
        for r in rows
    ]


def streaks(db: Session) -> schemas.StreakInfo:
    """Compute current and best consecutive-day consumption streaks."""
    day_col = func.date(models.ConsumptionLog.consumed_at)
    rows = db.execute(select(day_col).group_by(day_col).order_by(day_col)).all()
    days = sorted({_as_date(r[0]) for r in rows})

    if not days:
        return schemas.StreakInfo(current_streak=0, best_streak=0)

    best = 1
    run = 1
    for prev, cur in zip(days, days[1:]):
        if (cur - prev).days == 1:
            run += 1
        else:
            run = 1
        best = max(best, run)

    # Current streak: consecutive days ending today (or yesterday).
    today = datetime.now(timezone.utc).date()
    last_day = days[-1]
    gap = (today - last_day).days
    if gap > 1:
        current = 0
    else:
        current = 1
        for prev, cur in zip(reversed(days[:-1]), reversed(days)):
            if (cur - prev).days == 1:
                current += 1
            else:
                break

    return schemas.StreakInfo(current_streak=current, best_streak=best)


def _as_date(value: object) -> date:
    """func.date() returns a str on SQLite and a date on Postgres."""
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value))
