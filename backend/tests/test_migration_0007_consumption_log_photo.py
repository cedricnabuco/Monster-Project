"""Tests for migration 0007: add the photo_data column to consumption_logs.

Drives the real Alembic migration against a throwaway temp-file SQLite DB
(never the dev/prod database), following the pattern in
``tests/test_migration_0006_badge_unlocks.py``:

- Upgrade to 0006 so the pre-photo schema exists and assert that
  ``consumption_logs.photo_data`` is absent.
- Upgrade to 0007: the ``photo_data`` column appears and round-trips a value.
- Downgrade back to 0006: the ``photo_data`` column is gone again while the
  other columns and previously inserted rows are preserved.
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
    fd, path = tempfile.mkstemp(suffix=".db", prefix="mig0007_test_")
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


def _seed_consumption_log(engine) -> None:
    """Insert a monster + consumption_log row to exercise data preservation."""
    ts = "2026-03-06T12:00:00+00:00"
    with engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO monsters (name, flavor, created_at) VALUES "
                "('Original', 'Classic', :ts)"
            ),
            {"ts": ts},
        )
        monster_id = conn.execute(
            text("SELECT id FROM monsters WHERE name = 'Original'")
        ).scalar_one()
        conn.execute(
            text(
                "INSERT INTO consumption_logs "
                "(monster_id, consumed_at, situation, volume_ml, created_at) "
                "VALUES (:mid, :ts, 'gym', 473, :ts)"
            ),
            {"mid": monster_id, "ts": ts},
        )


def test_migration_0007_adds_and_drops_photo_data(temp_db) -> None:
    """End-to-end 0007 run on a temp DB: upgrade adds, downgrade removes."""
    from alembic import command

    cfg = _alembic_config(temp_db)
    engine = create_engine(temp_db)

    try:
        command.upgrade(cfg, "0006_badge_unlocks")

        # Pre-photo schema: column absent, seed a row to prove it survives.
        assert "photo_data" not in _column_names(engine, "consumption_logs")
        _seed_consumption_log(engine)
        pre_columns = _column_names(engine, "consumption_logs")

        command.upgrade(cfg, "0007_consumption_log_photo")

        # Column now exists and round-trips an update.
        post_columns = _column_names(engine, "consumption_logs")
        assert "photo_data" in post_columns
        assert post_columns == pre_columns | {"photo_data"}

        with engine.begin() as conn:
            conn.execute(
                text(
                    "UPDATE consumption_logs SET photo_data = "
                    "'data:image/png;base64,AAAA'"
                )
            )
        with engine.connect() as conn:
            stored = conn.execute(
                text("SELECT photo_data FROM consumption_logs")
            ).scalar_one()
        assert stored == "data:image/png;base64,AAAA"

        command.downgrade(cfg, "0006_badge_unlocks")

        # Column gone, other columns and the seeded row preserved.
        reverted_columns = _column_names(engine, "consumption_logs")
        assert "photo_data" not in reverted_columns
        assert reverted_columns == pre_columns

        with engine.connect() as conn:
            situation, volume = conn.execute(
                text("SELECT situation, volume_ml FROM consumption_logs")
            ).one()
        assert situation == "gym"
        assert volume == 473
    finally:
        engine.dispose()
