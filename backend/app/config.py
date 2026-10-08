"""Application configuration via pydantic-settings."""
from __future__ import annotations

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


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

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        """Allow CORS_ORIGINS to be provided as a comma-separated string."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


settings = Settings()
