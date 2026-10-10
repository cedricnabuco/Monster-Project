"""Pydantic v2 schemas for request/response models."""
from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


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


# ──────────────────────────── Export ────────────────────────────
class ExportBundle(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    exported_at: datetime
    monsters: list[MonsterOut]
    reviews: list[ReviewOut]
    logs: list[ConsumptionLogOut]
