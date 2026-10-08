"""Database engine, session factory and FastAPI dependency."""
from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


@event.listens_for(Engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:
    """Enable ``ON DELETE CASCADE`` on SQLite.

    SQLite ships with foreign-key enforcement off by default, so the
    ``ondelete="CASCADE"`` constraints (and the ORM ``passive_deletes``
    relationships that defer to them) are silently ignored unless we turn
    them on per connection. Postgres enforces FKs natively, so this guard is
    scoped to connections that understand the PRAGMA. Keeps dev/test cascade
    behavior aligned with production.
    """
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
    except Exception:  # noqa: BLE001 — non-SQLite drivers reject the PRAGMA
        pass
    finally:
        cursor.close()


def _engine_kwargs(database_url: str) -> dict:
    """SQLite needs check_same_thread disabled; other backends do not."""
    if database_url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    return {}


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
