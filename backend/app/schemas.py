"""Pydantic v2 schemas for request/response models."""
from __future__ import annotations

import re
from datetime import date, datetime, timezone
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator

from app.config import settings


def _to_utc_iso(value: datetime) -> str:
    """Serialize a datetime as a UTC-aware ISO-8601 string.

    Instants are stored in UTC (``models._utcnow`` is tz-aware UTC and the
    columns are ``DateTime(timezone=True)``), but SQLite drops tzinfo on read,
    so values arriving here are frequently *naive*. We treat a naive datetime
    as UTC and render the offset explicitly, so the frontend's ``new Date(...)``
    parses the correct instant instead of reinterpreting a bare string as local
    time (the "+3h ahead" diary bug).
    """
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    else:
        value = value.astimezone(timezone.utc)
    return value.isoformat()


# Shared datetime type for every response field: emits a UTC-aware ISO string
# (``...+00:00``) in JSON output. ``when_used="json"`` keeps Python-side
# ``model_dump()`` returning real ``datetime`` objects for internal callers.
UtcDatetime = Annotated[
    datetime,
    PlainSerializer(_to_utc_iso, return_type=str, when_used="json"),
]

# ``color`` is normalized to a full 6-digit hex string (``#RRGGBB``) or null.
# This resolves the DevPlan.md "color ambíguo" backlog item: the seed used to
# store Portuguese names (e.g. "Preto/Prata") that are not valid CSS colors.
# 3-digit ``#RGB`` shorthand is intentionally rejected — the frontend drives
# inline styles from this value and expects the full form.
_HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _validate_hex_color(value: str | None) -> str | None:
    """Accept null or a full ``#RRGGBB`` hex string; reject anything else."""
    if value is None:
        return value
    if not _HEX_COLOR_RE.fullmatch(value):
        raise ValueError(
            "color must be null or a hex string in the form #RRGGBB "
            "(6 hex digits; 3-digit shorthand and color names are rejected)"
        )
    return value


# ``photo_data`` holds the full image embedded as a base64 data URL
# (``data:image/<type>;base64,<payload>``). We reject anything that isn't a
# plausible image data URL and anything larger than ``MAX_PHOTO_DATA_CHARS`` so
# request validation (not the DB) bounds row size — both surface as HTTP 422.
_PHOTO_DATA_PREFIX = "data:image/"


def _validate_photo_data(value: str | None) -> str | None:
    """Accept null or an image data URL within the size limit; else reject."""
    if value is None:
        return value
    if not value.startswith(_PHOTO_DATA_PREFIX):
        raise ValueError(
            "photo_data must be null or an image data URL starting with "
            f"{_PHOTO_DATA_PREFIX!r}"
        )
    if len(value) > settings.MAX_PHOTO_DATA_CHARS:
        raise ValueError(
            f"photo_data exceeds the maximum of {settings.MAX_PHOTO_DATA_CHARS} "
            "characters"
        )
    return value


# ──────────────────────────── Monster ────────────────────────────
class MonsterBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    line: str | None = Field(default=None, max_length=80)
    color: str | None = Field(default=None, max_length=40)
    flavor: str | None = Field(default=None, max_length=120)
    caffeine_mg: int | None = Field(default=None, ge=0)
    volume_ml: int | None = Field(default=None, ge=0)
    calories: int | None = Field(default=None, ge=0)
    sugar_g: int | None = Field(default=None, ge=0)
    country: str | None = Field(default=None, max_length=80)
    photo_url: str | None = Field(default=None, max_length=500)
    background_image: str | None = Field(default=None, max_length=500)

    @field_validator("color")
    @classmethod
    def _color_is_hex(cls, value: str | None) -> str | None:
        return _validate_hex_color(value)


class MonsterCreate(MonsterBase):
    pass


class MonsterUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    line: str | None = Field(default=None, max_length=80)
    color: str | None = Field(default=None, max_length=40)
    flavor: str | None = Field(default=None, max_length=120)
    caffeine_mg: int | None = Field(default=None, ge=0)
    volume_ml: int | None = Field(default=None, ge=0)
    calories: int | None = Field(default=None, ge=0)
    sugar_g: int | None = Field(default=None, ge=0)
    country: str | None = Field(default=None, max_length=80)
    photo_url: str | None = Field(default=None, max_length=500)
    background_image: str | None = Field(default=None, max_length=500)

    @field_validator("color")
    @classmethod
    def _color_is_hex(cls, value: str | None) -> str | None:
        return _validate_hex_color(value)


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monster_id: int
    tried: bool
    stars: int | None
    note: str | None
    updated_at: UtcDatetime


class MonsterOut(MonsterBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: UtcDatetime
    review: ReviewOut | None = None


# ──────────────────────────── Review ────────────────────────────
class ReviewUpsert(BaseModel):
    tried: bool = True
    stars: int | None = Field(default=None, ge=1, le=7)
    note: str | None = None


# ──────────────────────── Consumption Log ────────────────────────
class ConsumptionLogCreate(BaseModel):
    monster_id: int
    situation: str | None = None
    volume_ml: int | None = Field(default=None, ge=0)
    consumed_at: datetime | None = None
    photo_data: str | None = None

    @field_validator("photo_data")
    @classmethod
    def _photo_data_is_valid(cls, value: str | None) -> str | None:
        return _validate_photo_data(value)


class ConsumptionLogUpdate(BaseModel):
    monster_id: int | None = None
    situation: str | None = Field(default=None, max_length=500)
    volume_ml: int | None = Field(default=None, ge=0)
    consumed_at: datetime | None = None
    photo_data: str | None = None

    @field_validator("photo_data")
    @classmethod
    def _photo_data_is_valid(cls, value: str | None) -> str | None:
        return _validate_photo_data(value)


class ConsumptionLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monster_id: int
    consumed_at: UtcDatetime
    situation: str | None
    volume_ml: int | None
    photo_data: str | None
    created_at: UtcDatetime


# ──────────────────────────── Stats ────────────────────────────
class StatsSummary(BaseModel):
    total_monsters: int
    total_tried: int
    total_consumptions: int
    total_caffeine_mg: int
    total_volume_ml: int
    average_stars: float | None
    favorite_monster_id: int | None
    favorite_monster_name: str | None


class ConsumptionByMonster(BaseModel):
    monster_id: int
    monster_name: str
    # Per-can hex color (``#RRGGBB``) or null, so the frontend can tint bars.
    color: str | None
    count: int


class ConsumptionOverTime(BaseModel):
    day: date
    count: int


class CaffeineByPeriod(BaseModel):
    day: date
    caffeine_mg: int


class ConsumptionByWeek(BaseModel):
    week_start_date: date
    count: int


class StreakInfo(BaseModel):
    current_streak: int
    best_streak: int


class HeatmapCell(BaseModel):
    day: date
    count: int


# ──────────────────── Period highlights (Onda 4) ────────────────────
class MonsterRef(BaseModel):
    """A lightweight reference to a monster used inside highlights."""

    id: int
    name: str
    color: str | None


class FavoriteHighlight(MonsterRef):
    count: int


class TopDayHighlight(BaseModel):
    day: date
    count: int


class PeriodHighlights(BaseModel):
    """Narrative highlights for the selected period.

    Always present: ``total_count`` (cans in the period), ``favorite`` (most
    consumed in the period, null when the period is empty) and ``caffeine_mg``
    (caffeine in the period). The remaining fields are conditional and come as
    empty lists / null when they don't apply:

    - ``top_day``: the local day with the most consumptions (null if empty).
    - ``rare``: cans consumed in the period that rank among the 5 least-consumed
      of all time (only cans with ≥1 log).
    - ``debut``: cans whose first-ever consumption (local) fell in this period.
    - ``international``: cans with ``country != 'Brasil'`` (or null) consumed in
      the period. Just another highlight — no special precedence.
    """

    total_count: int
    favorite: FavoriteHighlight | None
    caffeine_mg: int
    top_day: TopDayHighlight | None = None
    rare: list[MonsterRef] = []
    debut: list[MonsterRef] = []
    international: list[MonsterRef] = []


# ──────────────────────────── Gallery ────────────────────────────
class GalleryPhotoOut(BaseModel):
    """A consumption log that carries a photo, labeled with its can's name/color.

    Serialized directly from the labeled rows returned by
    ``crud.list_gallery_photos`` via attribute access.
    """

    model_config = ConfigDict(from_attributes=True)

    id: int
    consumed_at: UtcDatetime
    monster_name: str
    color: str | None
    situation: str | None
    photo_data: str


# ──────────────────────── Gamification (Onda 7) ─────────────────────
class BadgeOut(BaseModel):
    """A single gamification badge derived from the current data.

    ``current``/``target`` drive the progress bar; ``unlocked`` is
    ``current >= target and target > 0``. ``unlocked_at`` carries the unlock
    instant once persistence lands (FEAT-002) and is ``None`` in this phase.
    """

    id: str
    title: str
    description: str
    category: str
    current: int
    target: int
    unlocked: bool
    unlocked_at: UtcDatetime | None = None


class GamificationOut(BaseModel):
    badges: list[BadgeOut]


# ──────────────────────────── Export ────────────────────────────
class ExportBundle(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    exported_at: UtcDatetime
    monsters: list[MonsterOut]
    reviews: list[ReviewOut]
    logs: list[ConsumptionLogOut]
