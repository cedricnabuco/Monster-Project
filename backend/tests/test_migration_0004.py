"""Tests for migration 0004_volume_ml: add volume_ml to monsters and logs.

Drives the real Alembic migration against a throwaway temp-file SQLite DB
(never the dev/prod database), following the pattern in
``tests/test_migration_0003.py``:

- Upgrade to 0003_seven_stars so the pre-volume schema exists.
- Insert a monster + a consumption log.
- Upgrade to 0004_volume_ml: both tables gain a ``volume_ml`` column and the
  existing monster row is backfilled to 473 (the seed's can volume).
- Downgrade back to 0003_seven_stars: both columns are gone again.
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
    fd, path = tempfile.mkstemp(suffix=".db", prefix="mig0004_test_")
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


def test_migration_0004_adds_and_backfills_volume(temp_db) -> None:
    """End-to-end 0004 run on a temp DB.

    - Migrate to 0003 so the pre-volume schema exists.
    - Insert a monster and a log.
    - Upgrade to 0004: both tables gain `volume_ml`; the monster backfills 473.
    - Downgrade back to 0003: both columns are gone.
    """
    from alembic import command

    cfg = _alembic_config(temp_db)
    engine = create_engine(temp_db)

    try:
        command.upgrade(cfg, "0003_seven_stars")

        assert "volume_ml" not in _column_names(engine, "monsters")
        assert "volume_ml" not in _column_names(engine, "consumption_logs")

        # Seed one monster + one log (pre-volume columns only).
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO monsters (name, created_at) "
                    "VALUES ('Mango', '2024-01-01T00:00:00+00:00')"
                )
            )
            monster_id = conn.execute(
                text("SELECT id FROM monsters WHERE name = 'Mango'")
            ).scalar_one()
            conn.execute(
                text(
                    "INSERT INTO consumption_logs "
                    "(monster_id, consumed_at, created_at) "
                    "VALUES (:mid, '2024-01-01T08:00:00+00:00', "
                    "'2024-01-01T08:00:00+00:00')"
                ),
                {"mid": monster_id},
            )

        command.upgrade(cfg, "0004_volume_ml")

        assert "volume_ml" in _column_names(engine, "monsters")
        assert "volume_ml" in _column_names(engine, "consumption_logs")

        with engine.connect() as conn:
            monster_vol = conn.execute(
                text("SELECT volume_ml FROM monsters WHERE name = 'Mango'")
            ).scalar_one()
            log_vol = conn.execute(
                text("SELECT volume_ml FROM consumption_logs")
            ).scalar_one()
        # Existing monster backfilled to 473; the log override stays null.
        assert monster_vol == 473
        assert log_vol is None

        command.downgrade(cfg, "0003_seven_stars")

        assert "volume_ml" not in _column_names(engine, "monsters")
        assert "volume_ml" not in _column_names(engine, "consumption_logs")
    finally:
        engine.dispose()
