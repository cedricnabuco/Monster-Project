"""Datetime response fields must serialize UTC-aware (the diary "+3h" bug fix).

Instants are stored in UTC but SQLite drops tzinfo on read, so Pydantic used to
emit *naive* ISO strings (no ``Z``/offset). The browser then parsed them as
local time, shifting a true 16:17 UTC instant to display as 19:17 in UTC-3.
These tests lock in that every datetime response field now carries an explicit
UTC marker and represents the correct instant.
"""
from __future__ import annotations

from datetime import datetime, timezone

from app import schemas

from .conftest import make_monster


def _has_utc_marker(value: str) -> bool:
    return value.endswith("Z") or value.endswith("+00:00")


def test_consumption_log_naive_datetime_serializes_utc_aware() -> None:
    """A naive 19:17 datetime (as SQLite returns it) serializes as 19:17 UTC."""
    out = schemas.ConsumptionLogOut(
        id=18,
        monster_id=1,
        consumed_at=datetime(2026, 10, 30, 19, 17, 0),  # naive, as from SQLite
        situation=None,
        volume_ml=None,
        photo_data=None,
        created_at=datetime(2026, 10, 30, 16, 17, 27),  # naive
    )
    dumped = out.model_dump(mode="json")

    assert _has_utc_marker(dumped["consumed_at"]), dumped["consumed_at"]
    assert _has_utc_marker(dumped["created_at"]), dumped["created_at"]

    # The instant is preserved as UTC (no ±3h shift applied during serialization).
    assert datetime.fromisoformat(dumped["consumed_at"]) == datetime(
        2026, 10, 30, 19, 17, 0, tzinfo=timezone.utc
    )
    assert datetime.fromisoformat(dumped["created_at"]) == datetime(
        2026, 10, 30, 16, 17, 27, tzinfo=timezone.utc
    )


def test_logs_endpoint_returns_utc_aware_datetimes(client) -> None:
    """POSTing a 16:17 UTC instant round-trips through GET /logs as 16:17 UTC."""
    monster = make_monster(client)

    resp = client.post(
        "/api/logs",
        json={
            "monster_id": monster["id"],
            "consumed_at": "2026-10-30T16:17:00+00:00",
        },
    )
    assert resp.status_code == 201, resp.text

    logs = client.get("/api/logs").json()
    assert len(logs) == 1
    log = logs[0]

    assert _has_utc_marker(log["consumed_at"]), log["consumed_at"]
    assert _has_utc_marker(log["created_at"]), log["created_at"]
    # The stored instant is exactly what was sent (13:17 local in UTC-3).
    assert datetime.fromisoformat(log["consumed_at"]) == datetime(
        2026, 10, 30, 16, 17, 0, tzinfo=timezone.utc
    )


def test_monster_and_review_datetimes_are_utc_aware(client) -> None:
    monster = make_monster(client)

    # MonsterOut.created_at
    got = client.get(f"/api/monsters/{monster['id']}").json()
    assert _has_utc_marker(got["created_at"]), got["created_at"]

    # ReviewOut.updated_at
    review = client.put(
        f"/api/monsters/{monster['id']}/review",
        json={"tried": True, "stars": 5, "note": "ok"},
    ).json()
    assert _has_utc_marker(review["updated_at"]), review["updated_at"]


def test_export_json_datetimes_are_utc_aware(client) -> None:
    monster = make_monster(client)
    client.post("/api/logs", json={"monster_id": monster["id"]})

    bundle = client.get("/api/export/json").json()

    assert _has_utc_marker(bundle["exported_at"]), bundle["exported_at"]
    assert _has_utc_marker(bundle["monsters"][0]["created_at"])
    assert _has_utc_marker(bundle["logs"][0]["consumed_at"])
    assert _has_utc_marker(bundle["logs"][0]["created_at"])
