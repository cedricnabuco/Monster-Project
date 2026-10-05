"""SQLAlchemy 2.0 ORM models for the Monster Project."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Profile(Base):
    """A user profile (Netflix-style). Groundwork for future multi-user support.

    Not exposed in the API yet. Reviews and consumption logs carry an optional
    profile_id so the data model is ready; a default profile owns all existing
    rows until profile selection is actually built.
    """

    __tablename__ = "profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    color: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )


class Monster(Base):
    """A Monster Energy drink in the catalog."""

    __tablename__ = "monsters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    line: Mapped[str | None] = mapped_column(String(80), nullable=True)
    color: Mapped[str | None] = mapped_column(String(40), nullable=True)
    flavor: Mapped[str | None] = mapped_column(String(120), nullable=True)
    caffeine_mg: Mapped[int | None] = mapped_column(Integer, nullable=True)
    calories: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sugar_g: Mapped[int | None] = mapped_column(Integer, nullable=True)
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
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
    # Groundwork for multi-profile: nullable FK, no behavior change yet.
    profile_id: Mapped[int | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True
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
    # Groundwork for multi-profile: nullable FK, no behavior change yet.
    profile_id: Mapped[int | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    consumed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False, index=True
    )
    situation: Mapped[str | None] = mapped_column(Text, nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )

    monster: Mapped["Monster"] = relationship(back_populates="logs")
