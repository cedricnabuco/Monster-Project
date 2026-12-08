"""Unit tests for DATABASE_URL scheme normalization (hermetic, no real DB)."""
from __future__ import annotations

import pytest

from app.config import Settings, normalize_database_url


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        # Bare Postgres schemes get the psycopg v3 driver, query string intact.
        (
            "postgres://u:p@h/db?sslmode=require",
            "postgresql+psycopg://u:p@h/db?sslmode=require",
        ),
        (
            "postgresql://u:p@h/db",
            "postgresql+psycopg://u:p@h/db",
        ),
        # Left unchanged: SQLite and any URL that already names a driver.
        ("sqlite:///./monster.db", "sqlite:///./monster.db"),
        (
            "postgresql+psycopg://u:p@h/db?sslmode=require",
            "postgresql+psycopg://u:p@h/db?sslmode=require",
        ),
        (
            "postgresql+asyncpg://u:p@h/db",
            "postgresql+asyncpg://u:p@h/db",
        ),
    ],
)
def test_normalize_database_url(raw: str, expected: str) -> None:
    assert normalize_database_url(raw) == expected


def test_settings_applies_normalization() -> None:
    """The normalized value is what the rest of the app reads off Settings."""
    settings = Settings(DATABASE_URL="postgres://u:p@h/db?sslmode=require")
    assert settings.DATABASE_URL == "postgresql+psycopg://u:p@h/db?sslmode=require"
