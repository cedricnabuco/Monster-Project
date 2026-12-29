"""Application configuration via pydantic-settings."""
from __future__ import annotations

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Rewrite bare Postgres URLs to use the ``psycopg`` (v3) SQLAlchemy driver.

    Serverless Postgres providers (e.g. Neon on Vercel) inject a connection
    string of the form ``postgres://...`` or ``postgresql://...`` with no
    SQLAlchemy ``+driver`` segment. SQLAlchemy would then pick its default
    driver (psycopg2), which we do not install. We standardize on psycopg v3
    by rewriting only the scheme and leaving the rest of the URL — including
    any query string such as ``?sslmode=require`` — byte-for-byte intact.

    Untouched:
      * ``sqlite`` and every non-Postgres scheme.
      * URLs that already name a driver (``postgresql+psycopg://``,
        ``postgresql+asyncpg://``, ...), so an explicit choice always wins.
    """
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            # No ``+driver`` present (the scheme ends right at ``://``), so
            # attach psycopg v3 while preserving the full remainder verbatim.
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


class Settings(BaseSettings):
    """Runtime settings read from the environment or a local .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Default to a zero-config local SQLite database.
    DATABASE_URL: str = "sqlite:///./monster.db"

    # Origins allowed to call the API (the Vite dev server by default).
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]

    # Offset (in minutes) applied to UTC timestamps when computing the
    # "local day" used by stats and streak aggregations. This keeps the
    # backend aligned with the diary, which groups logs by the client's
    # local calendar day. Default is -180 (BRT, UTC-3). This is a single
    # server-wide offset, not per-client — fine for a personal app.
    LOCAL_DAY_OFFSET_MINUTES: int = -180

    # Maximum length (in characters) accepted for a consumption log's
    # ``photo_data`` base64 data URL. At ~1.33 chars per byte, 2,000,000
    # chars allows roughly a 1.5 MB image; larger uploads are rejected by
    # request validation to keep row sizes bounded.
    MAX_PHOTO_DATA_CHARS: int = 2_000_000

    @field_validator("DATABASE_URL", mode="after")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        """Ensure Postgres URLs use the psycopg v3 driver (see helper)."""
        return normalize_database_url(value)

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        """Allow CORS_ORIGINS to be provided as a comma-separated string."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


settings = Settings()
