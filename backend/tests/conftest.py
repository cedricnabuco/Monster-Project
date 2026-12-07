"""Pytest fixtures: isolated in-memory SQLite DB with get_db override."""
from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


@contextmanager
def fresh_client() -> Generator[TestClient, None, None]:
    """Yield a TestClient backed by a brand-new in-memory SQLite database.

    Each call builds and tears down its own engine, so callers get a fully
    isolated database. This is what property-based tests use to obtain a clean
    slate per generated example (a function-scoped fixture would be reused
    across all examples of a single ``@given`` run and leak state).
    """
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db() -> Generator:
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    with fresh_client() as test_client:
        yield test_client


def make_monster(client: TestClient, **overrides) -> dict:
    payload = {
        "name": "Monster Original",
        "line": "Original",
        "color": "#39FF14",
        "flavor": "Original",
        "caffeine_mg": 160,
        "calories": 210,
        "sugar_g": 54,
        "country": "USA",
    }
    payload.update(overrides)
    resp = client.post("/api/monsters", json=payload)
    assert resp.status_code == 201, resp.text
    return resp.json()
