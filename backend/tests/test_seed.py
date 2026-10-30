"""Tests for the idempotent catalog seed (app.seed).

Runs ``seed()`` against an isolated in-memory SQLite database (never the
dev/prod DB) by overriding ``SessionLocal`` for the duration of the test,
mirroring the in-memory setup used by the API tests in ``conftest.py``.
"""
from __future__ import annotations

import re
from collections.abc import Generator

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models, seed as seed_module
from app.database import Base

HEX_COLOR = re.compile(r"^#[0-9A-Fa-f]{6}$")


@pytest.fixture()
def seeding_session(monkeypatch) -> Generator[sessionmaker, None, None]:
    """Point ``app.seed.SessionLocal`` at a fresh in-memory SQLite DB."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    monkeypatch.setattr(seed_module, "SessionLocal", TestingSession)
    try:
        yield TestingSession
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def test_seed_is_idempotent(seeding_session) -> None:
    """Seeding twice inserts every row once, then inserts nothing more."""
    total = len(seed_module.SEED_MONSTERS)

    first = seed_module.seed()
    assert first == total  # first run inserts all N

    second = seed_module.seed()
    assert second == 0  # second run is a no-op (keyed by name)

    with seeding_session() as db:
        count = db.scalar(select(func.count()).select_from(models.Monster))
    assert count == total  # no duplicates


def test_seed_names_are_unique() -> None:
    """Every entry has a distinct name (seed() keys idempotency on name)."""
    names = [m["name"] for m in seed_module.SEED_MONSTERS]
    assert len(names) == len(set(names))


def test_seed_colors_are_hex_and_country_filled() -> None:
    """Every entry has a valid #RRGGBB color and a non-empty country."""
    for m in seed_module.SEED_MONSTERS:
        assert m["color"] is not None, m["name"]
        assert HEX_COLOR.match(m["color"]), (m["name"], m["color"])
        assert isinstance(m["country"], str) and m["country"].strip(), m["name"]


def test_seed_has_international_entries() -> None:
    """At least one entry is from a country other than Brasil (Task 7)."""
    countries = {m["country"] for m in seed_module.SEED_MONSTERS}
    assert any(c != "Brasil" for c in countries)
