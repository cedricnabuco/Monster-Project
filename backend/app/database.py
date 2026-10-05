"""Database engine, session factory and FastAPI dependency."""
from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


def _engine_kwargs(database_url: str) -> dict:
    """Per-backend engine options.

    SQLite needs check_same_thread disabled. For Postgres (production) we enable
    resilience options so a brief database hiccup never surfaces as a 500 to the
    phone:
      * pool_pre_ping — checks each pooled connection is alive before use and
        transparently reconnects if the server dropped it (the key protection).
      * pool_recycle — proactively refreshes connections before the server would
        time them out.
    """
    if database_url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    return {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }


engine = create_engine(settings.DATABASE_URL, **_engine_kwargs(settings.DATABASE_URL))

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session and ensure it is closed afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
