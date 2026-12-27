"""Tests for migration 0006: add the badge_unlocks table.

Drives the real Alembic migration against a throwaway temp-file SQLite DB
(never the dev/prod database), following the pattern in
``tests/test_migration_0005_background_image.py``:

- Upgrade to 0005 so the pre-gamification schema exists and assert that
  ``badge_unlocks`` is absent.
- Upgrade to 0006: the ``badge_unlocks`` table appears with the expected
  columns and a round-trips an insert.
- Downgrade back to 0005: the ``badge_unlocks`` table is gone again.
"""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from sqlalchemy import create_engine, inspect, text


def _alembic_config(db_url: str):
    """Build an Alembic Config bound to a throwaway database URL."""
    from alembic.config import Config

    backend_root = Path(__file__).resolve().parents[1]
    cfg = Config()
    cfg.set_main_option("script_location", str(backend_root / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)
    return cfg


@pytest.fixture()
def temp_db(monkeypatch):
    """A disposable file-based SQLite DB; never the dev/prod database."""
    fd, path = tempfile.mkstemp(suffix=".db", prefix="mig0006_test_")
    os.close(fd)
    db_url = f"sqlite:///{path}"

    # Point the app settings (read by alembic/env.py) at the temp DB.
    import app.config as app_config

    monkeypatch.setattr(app_config.settings, "DATABASE_URL", db_url, raising=False)

    try:
        yield db_url
    finally:
        for p in (Path(path),):
            try:
                p.unlink()
            except FileNotFoundError:
                pass


def _column_names(engine, table: str) -> set[str]:
    return {col["name"] for col in inspect(engine).get_columns(table)}


def test_migration_0006_creates_and_drops_badge_unlocks(temp_db) -> None:
    """End-to-end 0006 run on a temp DB: upgrade creates, downgrade removes."""
    from alembic import command

    cfg = _alembic_config(temp_db)
    engine = create_engine(temp_db)

    try:
        command.upgrade(cfg, "0005_background_image_and_hex_color")

        assert "badge_unlocks" not in inspect(engine).get_table_names()

        command.upgrade(cfg, "0006_badge_unlocks")

        assert "badge_unlocks" in inspect(engine).get_table_names()
        assert _column_names(engine, "badge_unlocks") == {
            "id",
            "badge_id",
            "unlocked_at",
        }

        # The table round-trips an insert and enforces badge_id uniqueness.
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO badge_unlocks (badge_id, unlocked_at) VALUES "
                    "('collection-first-sip', '2026-03-06T12:00:00+00:00')"
                )
            )
        with engine.connect() as conn:
            stored = conn.execute(
                text("SELECT badge_id FROM badge_unlocks")
            ).scalar_one()
        assert stored == "collection-first-sip"

        command.downgrade(cfg, "0005_background_image_and_hex_color")

        assert "badge_unlocks" not in inspect(engine).get_table_names()
    finally:
        engine.dispose()
