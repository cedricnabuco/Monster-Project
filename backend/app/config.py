"""Application configuration via pydantic-settings."""
from __future__ import annotations

import json

from pydantic import AliasChoices, Field, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings read from the environment or a local .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Default to a zero-config local SQLite database. Stored raw and normalized
    # by the DATABASE_URL property below: Fly.io injects a "postgres://" URL,
    # but our driver is psycopg v3, which SQLAlchemy only selects for the
    # "postgresql+psycopg://" scheme. We rewrite the scheme automatically.
    DATABASE_URL_RAW: str = Field(
        default="sqlite:///./monster.db",
        validation_alias=AliasChoices("DATABASE_URL", "DATABASE_URL_RAW"),
    )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def DATABASE_URL(self) -> str:
        """Normalized DB URL: force psycopg v3 for any Postgres scheme."""
        url = self.DATABASE_URL_RAW.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    # ── Object storage for diary photos (S3-compatible: Cloudflare R2 / B2) ──
    # When these are unset, the backend falls back to saving uploads on local
    # disk under STORAGE_LOCAL_DIR and serving them from /media (fine for dev;
    # NOT durable on ephemeral cloud hosts, hence the S3 path for production).
    # Set all of them as Fly.io secrets to enable the bucket.
    S3_ENDPOINT_URL: str = ""        # e.g. https://<accountid>.r2.cloudflarestorage.com
    S3_BUCKET: str = ""              # bucket name
    S3_ACCESS_KEY_ID: str = ""       # secret
    S3_SECRET_ACCESS_KEY: str = ""   # secret
    S3_REGION: str = "auto"          # R2 uses "auto"
    # Public base URL to read objects back (e.g. R2 public bucket URL or a CDN).
    # If empty, falls back to "{S3_ENDPOINT_URL}/{S3_BUCKET}".
    S3_PUBLIC_BASE_URL: str = ""

    # Local-disk fallback (dev only).
    STORAGE_LOCAL_DIR: str = "./media"

    # Max upload size for a diary photo (bytes). Default 5 MB.
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024

    # ── Backup para o Google Drive (OAuth, opcional) ──
    # Preencha via `fly secrets set ...`. Obtidos ao registrar um app OAuth no
    # Google Cloud e autorizar uma vez (ver backend/BACKUP.md para o passo a passo).
    GDRIVE_CLIENT_ID: str = ""         # secret
    GDRIVE_CLIENT_SECRET: str = ""     # secret
    GDRIVE_REFRESH_TOKEN: str = ""     # secret
    # ID da pasta no Drive onde os backups são gravados (opcional; raiz se vazio).
    GDRIVE_FOLDER_ID: str = ""
    # Agendamento automático: roda um backup a cada N horas (0 = desligado).
    BACKUP_INTERVAL_HOURS: int = 24

    @property
    def gdrive_enabled(self) -> bool:
        """True when the Google Drive OAuth credentials are all present."""
        return bool(
            self.GDRIVE_CLIENT_ID
            and self.GDRIVE_CLIENT_SECRET
            and self.GDRIVE_REFRESH_TOKEN
        )

    @property
    def s3_enabled(self) -> bool:
        """True when all required S3 settings are present."""
        return bool(
            self.S3_ENDPOINT_URL
            and self.S3_BUCKET
            and self.S3_ACCESS_KEY_ID
            and self.S3_SECRET_ACCESS_KEY
        )

    # Origins allowed to call the API. Kept as a RAW STRING on purpose:
    # pydantic-settings tries to JSON-decode env values for list-typed fields,
    # which breaks a plain comma-separated secret (e.g. the one set on Fly.io).
    # We store the raw text and parse it ourselves in `CORS_ORIGINS`, so both
    # a JSON array and a CSV string work in every environment.
    CORS_ORIGINS_RAW: str = Field(
        default="http://localhost:5173",
        # Read from the CORS_ORIGINS env var (what docker-compose and the dev
        # scripts already set); CORS_ORIGINS_RAW is just the internal name.
        validation_alias=AliasChoices("CORS_ORIGINS", "CORS_ORIGINS_RAW"),
    )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def CORS_ORIGINS(self) -> list[str]:
        """Allowed origins, accepting a JSON array or a comma-separated string.

        Examples that all work:
          - '["http://localhost:5173","https://app.vercel.app"]'  (JSON array)
          - 'http://localhost:5173, https://app.vercel.app'        (CSV)
        """
        text = self.CORS_ORIGINS_RAW.strip()
        if not text:
            return []
        if text.startswith("["):
            try:
                parsed = json.loads(text)
            except json.JSONDecodeError:
                parsed = None
            if isinstance(parsed, list):
                return [str(origin).strip() for origin in parsed if str(origin).strip()]
        return [origin.strip() for origin in text.split(",") if origin.strip()]


settings = Settings()
