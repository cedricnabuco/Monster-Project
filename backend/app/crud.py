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


# ──────────────────────── Period / bucketing ─────────────────────
# Allowed period selectors for the stats endpoints (Onda 4). Anything else is
# rejected at the router (422). ``all`` has no lower bound.
PERIODS: tuple[str, ...] = ("week", "month", "90d", "180d", "year", "all")

# Length of each period's window, in *local* calendar days (inclusive of
# today). ``all`` is unbounded and absent from this map.
_PERIOD_DAYS: dict[str, int] = {
    "week": 7,
    "month": 30,
    "90d": 90,
    "180d": 180,
    "year": 365,
}

# The time bucket each period aggregates its series into. Chosen so a typical
# 1–2 cans/day never produces a floor-scraping chart on the long windows.
_PERIOD_BUCKET: dict[str, str] = {
    "week": "day",
    "month": "day",
    "90d": "week",
    "180d": "week",
    "year": "month",
    "all": "month",
}


def period_window(period: str) -> tuple[date | None, date]:
    """Return the ``(start, end)`` local-day window for ``period``.

    ``end`` is always local *today* (inclusive). ``start`` is ``end`` minus the
    period length plus one (so ``week`` yields exactly 7 days including today).
    ``all`` has no lower bound and returns ``(None, today)``.
    """
    today = _local_today()
    if period == "all":
        return None, today
    days = _PERIOD_DAYS[period]
    return today - timedelta(days=days - 1), today


def bucket_for(period: str) -> str:
    """Return the time bucket (``'day'``/``'week'``/``'month'``) for ``period``."""
    return _PERIOD_BUCKET[period]


def _bucket_key(day: date, bucket: str) -> date:
    """Normalize a local calendar day to the start date of its bucket.

    - ``day`` → the day itself.
    - ``week`` → the Monday of that ISO week.
    - ``month`` → the first day of that month.
    """
    if bucket == "day":
        return day
    if bucket == "week":
        return day - timedelta(days=day.weekday())
    return day.replace(day=1)


def _period_filter(db: Session, period: str):
    """SQLAlchemy WHERE clause restricting logs to ``period``'s local-day window.

    Returns ``None`` for ``all`` (no restriction). The comparison is done on the
    dialect-aware local-day expression so it matches the diary's day grouping.

    The bounds are bound as Python ``date`` objects, not ISO strings. On
    Postgres ``_local_day_column`` yields a real ``date``, and comparing it
    against a ``date`` parameter uses the native ``date <= date`` operator; a
    string literal would raise ``operator does not exist: date <= varchar``. On
    SQLite ``func.date(...)`` yields text and SQLAlchemy binds the ``date`` as
    its ISO string, so the comparison stays ``text <op> text`` — identical
    behavior to before.
    """
    start, end = period_window(period)
    day_col = _local_day_column(db)
    if start is None:
        return day_col <= end
    return (day_col >= start) & (day_col <= end)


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
    # photo_data is optional; `**payload` carries it when the client sent it,
    # and it stays NULL otherwise (column is nullable).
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


# ──────────────────────────── Gallery ────────────────────────────
def list_gallery_photos(db: Session):
    """Consumption logs that carry a photo, newest first (for the gallery).

    Selects only logs whose ``photo_data`` is non-null, joining ``monsters`` to
    carry the can's ``name``/``color``. Ordered by ``consumed_at`` descending
    with ``id`` descending as the tiebreaker so same-instant logs are stable.

    Returns the raw labeled rows (each with ``id``, ``consumed_at``,
    ``monster_name``, ``color``, ``situation``, ``photo_data``), which
    ``schemas.GalleryPhotoOut`` can serialize directly via attribute access.
    """
    stmt = (
        select(
            models.ConsumptionLog.id,
            models.ConsumptionLog.consumed_at,
            models.Monster.name.label("monster_name"),
            models.Monster.color,
            models.ConsumptionLog.situation,
            models.ConsumptionLog.photo_data,
        )
        .join(models.Monster, models.Monster.id == models.ConsumptionLog.monster_id)
        .where(models.ConsumptionLog.photo_data.isnot(None))
        .order_by(
            models.ConsumptionLog.consumed_at.desc(),
            models.ConsumptionLog.id.desc(),
        )
    )
    return db.execute(stmt).all()


# ──────────────────────────── Stats ────────────────────────────
def stats_summary(db: Session, period: str = "all") -> schemas.StatsSummary:
    """Summary stats. ``total_tried`` is always global (catalog progress); the
    consumption-derived totals (``total_consumptions``, caffeine, volume,
    favorite) are restricted to ``period``'s local-day window.
    """
    period_clause = _period_filter(db, period)

    # Catalog progress is global by nature — never windowed.
    total_monsters = db.scalar(select(func.count(models.Monster.id))) or 0
    total_tried = (
        db.scalar(
            select(func.count(models.Review.id)).where(models.Review.tried.is_(True))
        )
        or 0
    )

    consumptions_stmt = select(func.count(models.ConsumptionLog.id))
    if period_clause is not None:
        consumptions_stmt = consumptions_stmt.where(period_clause)
    total_consumptions = db.scalar(consumptions_stmt) or 0

    caffeine_stmt = (
        select(func.coalesce(func.sum(models.Monster.caffeine_mg), 0))
        .select_from(models.ConsumptionLog)
        .join(models.Monster, models.Monster.id == models.ConsumptionLog.monster_id)
    )
    if period_clause is not None:
        caffeine_stmt = caffeine_stmt.where(period_clause)
    total_caffeine = db.scalar(caffeine_stmt) or 0

    # Sum the EFFECTIVE per-log volume: the log's own override wins, falling
    # back to the monster's default, then 0 (mirrors total_caffeine but with
    # the per-log override coalesce).
    volume_stmt = (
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
    if period_clause is not None:
        volume_stmt = volume_stmt.where(period_clause)
    total_volume = db.scalar(volume_stmt) or 0

    # Average stars is global (a property of the reviews, not of a window).
    avg_stars = db.scalar(
        select(func.avg(models.Review.stars)).where(
            models.Review.stars.isnot(None)
        )
    )

    fav_stmt = (
        select(
            models.Monster.id,
            models.Monster.name,
            func.count(models.ConsumptionLog.id).label("cnt"),
        )
        .join(models.ConsumptionLog, models.ConsumptionLog.monster_id == models.Monster.id)
        .group_by(models.Monster.id)
        .order_by(func.count(models.ConsumptionLog.id).desc(), models.Monster.name)
    )
    if period_clause is not None:
        fav_stmt = fav_stmt.where(period_clause)
    fav_row = db.execute(fav_stmt).first()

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


def consumption_by_monster(
    db: Session, period: str = "all"
) -> list[schemas.ConsumptionByMonster]:
    """Per-monster consumption counts within ``period``, carrying each can's
    ``color`` so the frontend can tint the bars per can.
    """
    period_clause = _period_filter(db, period)
    stmt = (
        select(
            models.Monster.id,
            models.Monster.name,
            models.Monster.color,
            func.count(models.ConsumptionLog.id).label("cnt"),
        )
        .join(models.ConsumptionLog, models.ConsumptionLog.monster_id == models.Monster.id)
        .group_by(models.Monster.id)
        .order_by(func.count(models.ConsumptionLog.id).desc(), models.Monster.name)
    )
    if period_clause is not None:
        stmt = stmt.where(period_clause)
    rows = db.execute(stmt).all()
    return [
        schemas.ConsumptionByMonster(
            monster_id=r.id, monster_name=r.name, color=r.color, count=r.cnt
        )
        for r in rows
    ]


def consumption_over_time(
    db: Session, period: str = "all"
) -> list[schemas.ConsumptionOverTime]:
    """Consumption counts over time, bucketed by ``period``'s bucket (day/week/
    month). Days are grouped by the local calendar day in SQL, then rolled into
    buckets in pure Python for identical results on SQLite and Postgres.
    """
    period_clause = _period_filter(db, period)
    bucket = bucket_for(period)
    day_col = _local_day_column(db)
    stmt = (
        select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
        .group_by(day_col)
    )
    if period_clause is not None:
        stmt = stmt.where(period_clause)
    rows = db.execute(stmt).all()
    buckets: dict[date, int] = {}
    for r in rows:
        key = _bucket_key(_as_date(r.day), bucket)
        buckets[key] = buckets.get(key, 0) + int(r.cnt)
    return [
        schemas.ConsumptionOverTime(day=k, count=buckets[k]) for k in sorted(buckets)
    ]


def caffeine_by_period(
    db: Session, period: str = "all"
) -> list[schemas.CaffeineByPeriod]:
    """Caffeine (mg) summed per time bucket within ``period`` (day/week/month).

    Same dialect-safe pattern as ``consumption_over_time``: aggregate per local
    day in SQL, then roll into buckets in Python.
    """
    period_clause = _period_filter(db, period)
    bucket = bucket_for(period)
    day_col = _local_day_column(db)
    stmt = (
        select(
            day_col.label("day"),
            func.coalesce(func.sum(models.Monster.caffeine_mg), 0).label("caffeine"),
        )
        .join(models.Monster, models.Monster.id == models.ConsumptionLog.monster_id)
        .group_by(day_col)
    )
    if period_clause is not None:
        stmt = stmt.where(period_clause)
    rows = db.execute(stmt).all()
    buckets: dict[date, int] = {}
    for r in rows:
        key = _bucket_key(_as_date(r.day), bucket)
        buckets[key] = buckets.get(key, 0) + int(r.caffeine)
    return [
        schemas.CaffeineByPeriod(day=k, caffeine_mg=buckets[k]) for k in sorted(buckets)
    ]


def consumption_heatmap(db: Session, period: str = "all") -> list[schemas.HeatmapCell]:
    """Per-local-day consumption counts within ``period`` (GitHub-style grid).

    Always keyed by the raw local day (never bucketed) so the frontend can lay
    out a calendar. Only days with ≥1 consumption are returned; the frontend
    fills the gaps for the grid.
    """
    period_clause = _period_filter(db, period)
    day_col = _local_day_column(db)
    stmt = (
        select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
        .group_by(day_col)
        .order_by(day_col)
    )
    if period_clause is not None:
        stmt = stmt.where(period_clause)
    rows = db.execute(stmt).all()
    return [
        schemas.HeatmapCell(day=_as_date(r.day), count=int(r.cnt)) for r in rows
    ]


def period_highlights(db: Session, period: str = "all") -> schemas.PeriodHighlights:
    """Compute the narrative highlights card for ``period``.

    See ``schemas.PeriodHighlights`` for the field contract. "Rare" is pinned to
    the 5 least-consumed cans of all time (cans with ≥1 log), intersected with
    what was actually consumed in the period. "Debut" is a can whose first-ever
    (all-time) consumption fell inside the window. "International" is any can
    consumed in the period with ``country != 'Brasil'`` (or null).
    """
    period_clause = _period_filter(db, period)
    start, end = period_window(period)
    day_col = _local_day_column(db)

    def _with_period(stmt):
        return stmt.where(period_clause) if period_clause is not None else stmt

    # Total cans + caffeine in the period.
    total_count = db.scalar(_with_period(select(func.count(models.ConsumptionLog.id)))) or 0
    caffeine = (
        db.scalar(
            _with_period(
                select(func.coalesce(func.sum(models.Monster.caffeine_mg), 0))
                .select_from(models.ConsumptionLog)
                .join(
                    models.Monster,
                    models.Monster.id == models.ConsumptionLog.monster_id,
                )
            )
        )
        or 0
    )

    # Per-monster counts in the period (drives favorite / rare / debut / intl).
    rows = db.execute(
        _with_period(
            select(
                models.Monster.id,
                models.Monster.name,
                models.Monster.color,
                models.Monster.country,
                func.count(models.ConsumptionLog.id).label("cnt"),
            )
            .join(
                models.ConsumptionLog,
                models.ConsumptionLog.monster_id == models.Monster.id,
            )
            .group_by(models.Monster.id)
            .order_by(func.count(models.ConsumptionLog.id).desc(), models.Monster.name)
        )
    ).all()

    favorite = None
    if rows:
        top = rows[0]
        favorite = schemas.FavoriteHighlight(
            id=top.id, name=top.name, color=top.color, count=int(top.cnt)
        )

    period_monster_ids = {r.id for r in rows}

    # International cans consumed in the period (country != 'Brasil' or null).
    international = [
        schemas.MonsterRef(id=r.id, name=r.name, color=r.color)
        for r in rows
        if r.country != "Brasil"
    ]

    # "Rare": the 5 least-consumed cans of all time (cans with ≥1 log),
    # intersected with what was consumed in the period.
    rare: list[schemas.MonsterRef] = []
    if period_monster_ids:
        least_rows = db.execute(
            select(
                models.Monster.id,
                models.Monster.name,
                models.Monster.color,
            )
            .join(
                models.ConsumptionLog,
                models.ConsumptionLog.monster_id == models.Monster.id,
            )
            .group_by(models.Monster.id)
            .order_by(func.count(models.ConsumptionLog.id).asc(), models.Monster.name)
            .limit(5)
        ).all()
        rare = [
            schemas.MonsterRef(id=r.id, name=r.name, color=r.color)
            for r in least_rows
            if r.id in period_monster_ids
        ]

    # "Debut": cans whose first-ever local consumption day falls in the window.
    debut: list[schemas.MonsterRef] = []
    if period_monster_ids:
        first_rows = db.execute(
            select(
                models.Monster.id,
                models.Monster.name,
                models.Monster.color,
                func.min(day_col).label("first_day"),
            )
            .join(
                models.ConsumptionLog,
                models.ConsumptionLog.monster_id == models.Monster.id,
            )
            .group_by(models.Monster.id)
        ).all()
        for r in first_rows:
            if r.id not in period_monster_ids:
                continue
            first_day = _as_date(r.first_day)
            if (start is None or first_day >= start) and first_day <= end:
                debut.append(
                    schemas.MonsterRef(id=r.id, name=r.name, color=r.color)
                )

    # Top day: the local day with the most consumptions in the period.
    top_day = None
    day_rows = db.execute(
        _with_period(
            select(day_col.label("day"), func.count(models.ConsumptionLog.id).label("cnt"))
            .group_by(day_col)
            .order_by(func.count(models.ConsumptionLog.id).desc(), day_col)
        )
    ).all()
    if day_rows:
        best = day_rows[0]
        top_day = schemas.TopDayHighlight(day=_as_date(best.day), count=int(best.cnt))

    return schemas.PeriodHighlights(
        total_count=int(total_count),
        favorite=favorite,
        caffeine_mg=int(caffeine),
        top_day=top_day,
        rare=rare,
        debut=debut,
        international=international,
    )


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
