"""Pytest fixtures: isolated in-memory SQLite DB with get_db override."""
from __future__ import annotations

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    # In-memory SQLite shared across connections via StaticPool.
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
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def make_monster(client: TestClient, **overrides) -> dict:
    payload = {
        "name": "Monster Original",
        "line": "Original",
        "color": "Green",
        "flavor": "Original",
        "caffeine_mg": 160,
        "calories": 210,
        "sugar_g": 54,
        "country": "USA",
    }
    payload.update(overrides)
    resp = client.post("/monsters", json=payload)
    assert resp.status_code == 201, resp.text
    return resp.json()
