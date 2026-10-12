"""Tests for migration 0005: add background_image + normalize color to hex.

Drives the real Alembic migration against a throwaway temp-file SQLite DB
(never the dev/prod database), following the pattern in
``tests/test_migration_0004.py``:

- Upgrade to 0004_volume_ml so the pre-background schema exists.
- Insert a ``Juice Mango Loco`` row (color ``Amarelo/Laranja``) and a plain
  ``Laranja`` row.
- Upgrade to 0005: the ``background_image`` column appears, Mango Loco gets
  ``#FF6A00`` + the curated bg path, and the ``Laranja`` row becomes ``#FF8A1E``.
- Downgrade back to 0004: the ``background_image`` column is gone again.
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
    fd, path = tempfile.mkstemp(suffix=".db", prefix="mig0005_test_")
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


def test_migration_0005_adds_bg_and_normalizes_color(temp_db) -> None:
    """End-to-end 0005 run on a temp DB."""
    from alembic import command

    cfg = _alembic_config(temp_db)
    engine = create_engine(temp_db)

    try:
        command.upgrade(cfg, "0004_volume_ml")

        assert "background_image" not in _column_names(engine, "monsters")

        # Seed two rows with legacy Portuguese color names.
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO monsters (name, color, created_at) VALUES "
                    "('Juice Mango Loco', 'Amarelo/Laranja', "
                    "'2024-01-01T00:00:00+00:00')"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO monsters (name, color, created_at) VALUES "
                    "('Ultra Fiesta Mango', 'Laranja', "
                    "'2024-01-01T00:00:00+00:00')"
                )
            )

        command.upgrade(cfg, "0005_background_image_and_hex_color")

        assert "background_image" in _column_names(engine, "monsters")

        with engine.connect() as conn:
            mango = conn.execute(
                text(
                    "SELECT color, background_image FROM monsters "
                    "WHERE name = 'Juice Mango Loco'"
                )
            ).one()
            laranja_color = conn.execute(
                text("SELECT color FROM monsters WHERE name = 'Ultra Fiesta Mango'")
            ).scalar_one()
            # No color value remains a non-hex Portuguese name.
            non_hex = conn.execute(
                text(
                    "SELECT COUNT(*) FROM monsters "
                    "WHERE color IS NOT NULL AND color NOT LIKE '#%'"
                )
            ).scalar_one()

        assert mango.color == "#FF6A00"
        assert mango.background_image == "/images/monsters/mango-loco/bg.jpg"
        assert laranja_color == "#FF8A1E"
        assert non_hex == 0

        command.downgrade(cfg, "0004_volume_ml")

        assert "background_image" not in _column_names(engine, "monsters")
    finally:
        engine.dispose()
