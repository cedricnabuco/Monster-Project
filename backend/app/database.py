"""Database engine, session factory and FastAPI dependency."""
from __future__ import annotations

import sqlite3
from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


def _is_sqlite_dbapi_connection(dbapi_connection) -> bool:
    """Return ``True`` only for a stdlib ``sqlite3`` DBAPI connection.

    The ``connect`` event fires for every engine, so gating is mandatory:
    running ``PRAGMA foreign_keys=ON`` on Postgres is a syntax error that
    aborts the current psycopg transaction, which then fails the next
    statement SQLAlchemy issues (e.g. dialect init). We decide up front from
    the driver connection's type instead of execute-and-swallow, which would
    leave that aborted transaction behind.
    """
    return isinstance(dbapi_connection, sqlite3.Connection)


@event.listens_for(Engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:
    """Enable ``ON DELETE CASCADE`` on SQLite.

    SQLite ships with foreign-key enforcement off by default, so the
    ``ondelete="CASCADE"`` constraints (and the ORM ``passive_deletes``
    relationships that defer to them) are silently ignored unless we turn
    them on per connection. Postgres enforces FKs natively, so this listener
    emits the PRAGMA only when the DBAPI connection is a SQLite one and is a
    no-op for every other backend. Keeps dev/test cascade behavior aligned
    with production.
    """
    if not _is_sqlite_dbapi_connection(dbapi_connection):
        return
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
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
