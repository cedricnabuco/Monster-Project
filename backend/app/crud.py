"""Database access and aggregation functions used by the routers."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app import models, schemas
from app.config import settings


# ──────────────────────── Timezone helpers ───────────────────────
def _local_day_column(db: Session):
    """SQL expression for the *local* calendar day of ``consumed_at``.

    Timestamps are stored in UTC. We shift them by the configured offset
    (``LOCAL_DAY_OFFSET_MINUTES``) before truncating to a date so that the
    backend groups logs by the same local calendar day as the diary UI.

    The expression is dialect-aware so it yields the same local calendar day
    on both engines the project targets. The dialect is read from the live
    session (``db.bind.dialect.name``) rather than from ``settings`` so the
    SQL always matches the engine actually executing the query — in tests the
    session is overridden to an in-memory SQLite engine regardless of the
    ``DATABASE_URL`` the process was started with.

    - **SQLite:** ``func.date(consumed_at, '<offset> minutes')`` uses SQLite's
      native date modifier (e.g. ``'-180 minutes'``).
    - **Postgres:** shift ``consumed_at`` by the offset as an interval, then
      truncate to a date via ``func.date(...)``. ``func.make_interval``'s sixth
      positional argument is ``mins``, so this adds ``offset`` minutes.

    Either return shape flows through ``_as_date`` for normalization (SQLite
    returns a ``str``, Postgres a ``date``).
    """
    offset = settings.LOCAL_DAY_OFFSET_MINUTES
    col = models.ConsumptionLog.consumed_at
    if db.bind.dialect.name == "sqlite":
        return func.date(col, f"{offset} minutes")
    return func.date(col + func.make_interval(0, 0, 0, 0, 0, offset))


def _local_today() -> date:
    """Return "today" in the configured local offset (not raw UTC)."""
    now = datetime.now(timezone.utc) + timedelta(
        minutes=settings.LOCAL_DAY_OFFSET_MINUTES
    )
    return now.date()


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


def delete_monster(db: Session, monster: models.Monster) -> None:
    # ORM delete (not a bulk DELETE) so the declared cascade relationships
    # fire, removing the monster's review and consumption logs.
    db.delete(monster)
    db.commit()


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


def update_log(
    db: Session, log: models.ConsumptionLog, data: schemas.ConsumptionLogUpdate
) -> models.ConsumptionLog:
    # exclude_unset drops OMITTED fields (not explicit nulls). An explicitly
    # sent null survives here and must be guarded separately below.
    fields = data.model_dump(exclude_unset=True)
    # consumed_at / monster_id are NOT NULL columns: pop any explicitly-sent
    # null so a client cannot null them. (situation is nullable and keeps an
    # explicit null -> NULL.)
    for field in ("monster_id", "consumed_at"):
        if field in fields and fields[field] is None:
            fields.pop(field)
    for field, value in fields.items():
        setattr(log, field, value)
    db.commit()
    db.refresh(log)
    return log


def delete_log(db: Session, log: models.ConsumptionLog) -> None:
    db.delete(log)
    db.commit()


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

    # Sum the EFFECTIVE per-log volume: the log's own override wins, falling
    # back to the monster's default, then 0 (mirrors total_caffeine but with
    # the per-log override coalesce).
    total_volume = (
        db.scalar(
            select(
                func.coalesce(
                    func.sum(
                        func.coalesce(
                            models.ConsumptionLog.volume_ml,
                            models.Monster.volume_ml,
                            0,
                        )
                    ),
                    0,
                )
            )
            .select_from(models.ConsumptionLog)
            .join(models.Monster, models.Monster.id == models.ConsumptionLog.monster_id)
        )
        or 0
    )

    avg_stars = db.scalar(
        select(func.avg(models.Review.stars)).where(
            models.Review.stars.isnot(None)
        )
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
        total_volume_ml=int(total_volume),
        average_stars=round(float(avg_stars), 2) if avg_stars is not None else None,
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
    day_col = _local_day_column(db)
    rows = db.execute(
        select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
        .group_by(day_col)
        .order_by(day_col)
    ).all()
    return [
        schemas.ConsumptionOverTime(day=_as_date(r.day), count=r.cnt) for r in rows
    ]


def caffeine_by_period(db: Session) -> list[schemas.CaffeineByPeriod]:
    day_col = _local_day_column(db)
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


def consumption_by_week(db: Session) -> list[schemas.ConsumptionByWeek]:
    """Consumption counts per ISO week, keyed by the week's Monday.

    Days are grouped by the *local* calendar day (via ``_local_day_column``)
    then bucketed into ISO weeks in pure Python so the result is identical on
    SQLite and Postgres. Returned ascending by ``week_start_date``.
    """
    day_col = _local_day_column(db)
    rows = db.execute(
        select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
        .group_by(day_col)
    ).all()
    weekly: dict[date, int] = {}
    for r in rows:
        d = _as_date(r.day)
        week_start = d - timedelta(days=d.weekday())
        weekly[week_start] = weekly.get(week_start, 0) + int(r.cnt)
    return [
        schemas.ConsumptionByWeek(week_start_date=k, count=weekly[k])
        for k in sorted(weekly)
    ]


def streaks(db: Session) -> schemas.StreakInfo:
    """Compute current and best consumption streaks.

    A streak spans consecutive *local* calendar days. Its value is the total
    number of consumptions within that window (not the number of days): a day
    with 3 consumptions contributes 3. A calendar day with no consumption
    breaks the streak. Both ``current`` and ``best`` follow this rule.
    """
    day_col = _local_day_column(db)
    rows = db.execute(
        select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
        .group_by(day_col)
        .order_by(day_col)
    ).all()
    # Map of local day -> number of consumptions that day.
    counts: dict[date, int] = {_as_date(r.day): int(r.cnt) for r in rows}
    days = sorted(counts)

    if not days:
        return schemas.StreakInfo(current_streak=0, best_streak=0)

    # Best streak: largest sum of consumption counts over any window of
    # consecutive calendar days.
    best = 0
    run = 0
    prev: date | None = None
    for cur in days:
        if prev is not None and (cur - prev).days == 1:
            run += counts[cur]
        else:
            run = counts[cur]
        best = max(best, run)
        prev = cur

    # Current streak: sum of counts over the consecutive-day window that ends
    # today (gap == 0) or yesterday (gap == 1). A larger gap means the streak
    # is broken.
    today = _local_today()
    last_day = days[-1]
    gap = (today - last_day).days
    if gap > 1:
        current = 0
    else:
        current = counts[last_day]
        for prev_day, cur_day in zip(reversed(days[:-1]), reversed(days)):
            if (cur_day - prev_day).days == 1:
                current += counts[prev_day]
            else:
                break

    return schemas.StreakInfo(current_streak=current, best_streak=best)


def _as_date(value: object) -> date:
    """func.date() returns a str on SQLite and a date on Postgres."""
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value))
