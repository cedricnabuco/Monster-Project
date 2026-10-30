"""Pydantic v2 schemas for request/response models."""
from __future__ import annotations

import re
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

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
    updated_at: datetime


class MonsterOut(MonsterBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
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


class ConsumptionLogUpdate(BaseModel):
    monster_id: int | None = None
    situation: str | None = Field(default=None, max_length=500)
    volume_ml: int | None = Field(default=None, ge=0)
    consumed_at: datetime | None = None


class ConsumptionLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monster_id: int
    consumed_at: datetime
    situation: str | None
    volume_ml: int | None
    created_at: datetime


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


# ──────────────────────────── Export ────────────────────────────
class ExportBundle(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    exported_at: datetime
    monsters: list[MonsterOut]
    reviews: list[ReviewOut]
    logs: list[ConsumptionLogOut]
