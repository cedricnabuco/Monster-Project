"""SQLAlchemy 2.0 ORM models for the Monster Project."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Monster(Base):
    """A Monster Energy drink in the catalog."""

    __tablename__ = "monsters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    line: Mapped[str | None] = mapped_column(String(80), nullable=True)
    color: Mapped[str | None] = mapped_column(String(40), nullable=True)
    flavor: Mapped[str | None] = mapped_column(String(120), nullable=True)
    caffeine_mg: Mapped[int | None] = mapped_column(Integer, nullable=True)
    volume_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    calories: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sugar_g: Mapped[int | None] = mapped_column(Integer, nullable=True)
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Site-root-relative path to a curated per-can background image, e.g.
    # "/images/monsters/mango-loco/bg.jpg" (null when no curated art exists).
    background_image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )

    review: Mapped["Review | None"] = relationship(
        back_populates="monster",
        uselist=False,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    logs: Mapped[list["ConsumptionLog"]] = relationship(
        back_populates="monster",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="ConsumptionLog.consumed_at.desc()",
    )


class Review(Base):
    """A single personal review per monster (1:1 with Monster)."""

    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    monster_id: Mapped[int] = mapped_column(
        ForeignKey("monsters.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    tried: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    stars: Mapped[int | None] = mapped_column(Integer, nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    monster: Mapped["Monster"] = relationship(back_populates="review")


class ConsumptionLog(Base):
    """A daily log entry recording a monster that was consumed."""

    __tablename__ = "consumption_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    monster_id: Mapped[int] = mapped_column(
        ForeignKey("monsters.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    consumed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False, index=True
    )
    situation: Mapped[str | None] = mapped_column(Text, nullable=True)
    volume_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Base64 data URL of an optional photo attached to this log entry
    # (e.g. "data:image/jpeg;base64,..."), or null when no photo was attached.
    photo_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )

    monster: Mapped["Monster"] = relationship(back_populates="logs")


class BadgeUnlock(Base):
    """Persisted unlock instant for a gamification badge (Onda 7, Fase B).

    One row per unlocked badge, keyed by the engine's stable ``badge_id`` slug.
    ``unlocked_at`` records *when* the badge was first earned and is never
    rewritten while the badge stays unlocked (idempotency); the row is deleted
    when the badge's condition stops being met (revocation).
    """

    __tablename__ = "badge_unlocks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    badge_id: Mapped[str] = mapped_column(
        String(80), nullable=False, unique=True, index=True
    )
    unlocked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )
