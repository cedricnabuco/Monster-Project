"""Unit tests for the SQLite foreign-key PRAGMA gating (hermetic, no real DB)."""
from __future__ import annotations

import sqlite3
from unittest.mock import MagicMock

from app.database import _enable_sqlite_foreign_keys, _is_sqlite_dbapi_connection


def test_gate_true_for_sqlite_connection() -> None:
    conn = sqlite3.connect(":memory:")
    try:
        assert _is_sqlite_dbapi_connection(conn) is True
    finally:
        conn.close()


def test_gate_false_for_non_sqlite_connection() -> None:
    """A psycopg-style connection is a plain object, not a sqlite3.Connection."""
    assert _is_sqlite_dbapi_connection(MagicMock()) is False


def test_pragma_emitted_on_sqlite() -> None:
    conn = sqlite3.connect(":memory:")
    try:
        _enable_sqlite_foreign_keys(conn, connection_record=None)
        (enabled,) = conn.execute("PRAGMA foreign_keys").fetchone()
        assert enabled == 1
    finally:
        conn.close()


def test_pragma_skipped_on_non_sqlite() -> None:
    """On a non-SQLite backend the listener must not touch the connection."""
    dbapi_connection = MagicMock()
    _enable_sqlite_foreign_keys(dbapi_connection, connection_record=None)
    dbapi_connection.cursor.assert_not_called()
