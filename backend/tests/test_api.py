"""API tests covering catalog, reviews, logs, ranking, stats, streaks, export."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from tests.conftest import make_monster


def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_monster_crud(client):
    created = make_monster(client, name="Mango Loco")
    monster_id = created["id"]
    assert created["name"] == "Mango Loco"

    # list
    resp = client.get("/monsters")
    assert resp.status_code == 200
    assert len(resp.json()) == 1

    # get
    resp = client.get(f"/monsters/{monster_id}")
    assert resp.status_code == 200
    assert resp.json()["id"] == monster_id

    # patch
    resp = client.patch(f"/monsters/{monster_id}", json={"color": "Yellow"})
    assert resp.status_code == 200
    assert resp.json()["color"] == "Yellow"

    # missing
    assert client.get("/monsters/9999").status_code == 404


def test_duplicate_monster_name_conflict(client):
    make_monster(client, name="Ultra White")
    resp = client.post("/monsters", json={"name": "Ultra White"})
    assert resp.status_code == 409


def test_review_upsert_and_stars_validation(client):
    monster = make_monster(client)
    mid = monster["id"]

    # reject out-of-range stars
    assert client.put(f"/monsters/{mid}/review", json={"stars": 6}).status_code == 422
    assert client.put(f"/monsters/{mid}/review", json={"stars": 0}).status_code == 422

    # create
    resp = client.put(
        f"/monsters/{mid}/review", json={"tried": True, "stars": 5, "note": "great"}
    )
    assert resp.status_code == 200
    assert resp.json()["stars"] == 5

    # update (upsert, still 1:1)
    resp = client.put(f"/monsters/{mid}/review", json={"tried": True, "stars": 3})
    assert resp.status_code == 200
    assert resp.json()["stars"] == 3

    # fetched review
    resp = client.get(f"/monsters/{mid}/review")
    assert resp.status_code == 200
    assert resp.json()["stars"] == 3


def test_consumption_logs_ordering(client):
    monster = make_monster(client)
    mid = monster["id"]

    older = datetime(2024, 1, 1, 8, 0, tzinfo=timezone.utc)
    newer = datetime(2024, 1, 2, 8, 0, tzinfo=timezone.utc)

    client.post(
        "/logs",
        json={"monster_id": mid, "situation": "morning", "consumed_at": older.isoformat()},
    )
    client.post(
        "/logs",
        json={"monster_id": mid, "situation": "gym", "consumed_at": newer.isoformat()},
    )

    resp = client.get("/logs")
    assert resp.status_code == 200
    logs = resp.json()
    assert len(logs) == 2
    # newest first
    assert logs[0]["situation"] == "gym"
    assert logs[1]["situation"] == "morning"

    # unknown monster rejected
    assert client.post("/logs", json={"monster_id": 9999}).status_code == 404


def test_ranking_order(client):
    a = make_monster(client, name="A")
    b = make_monster(client, name="B")
    c = make_monster(client, name="C-untried")

    client.put(f"/monsters/{a['id']}/review", json={"tried": True, "stars": 3})
    client.put(f"/monsters/{b['id']}/review", json={"tried": True, "stars": 5})
    # c has no review -> excluded from ranking

    resp = client.get("/monsters/ranking")
    assert resp.status_code == 200
    ranking = resp.json()
    assert [m["name"] for m in ranking] == ["B", "A"]


def test_stats_summary(client):
    monster = make_monster(client, caffeine_mg=160)
    mid = monster["id"]
    client.put(f"/monsters/{mid}/review", json={"tried": True, "stars": 4})
    client.post("/logs", json={"monster_id": mid, "situation": "x"})
    client.post("/logs", json={"monster_id": mid, "situation": "y"})

    resp = client.get("/stats/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_monsters"] == 1
    assert data["total_tried"] == 1
    assert data["total_consumptions"] == 2
    assert data["total_caffeine_mg"] == 320
    assert data["average_stars"] == 4.0
    assert data["favorite_monster_id"] == mid


def test_streaks_two_consecutive_days(client):
    monster = make_monster(client)
    mid = monster["id"]

    today = datetime.now(timezone.utc)
    yesterday = today - timedelta(days=1)

    client.post(
        "/logs", json={"monster_id": mid, "consumed_at": yesterday.isoformat()}
    )
    client.post("/logs", json={"monster_id": mid, "consumed_at": today.isoformat()})

    resp = client.get("/stats/streaks")
    assert resp.status_code == 200
    data = resp.json()
    assert data["current_streak"] == 2
    assert data["best_streak"] == 2


def test_stats_by_monster_and_over_time_and_caffeine(client):
    monster = make_monster(client, caffeine_mg=150)
    mid = monster["id"]
    stamp = datetime(2024, 3, 1, 9, 0, tzinfo=timezone.utc)
    client.post("/logs", json={"monster_id": mid, "consumed_at": stamp.isoformat()})

    by_monster = client.get("/stats/by-monster").json()
    assert by_monster[0]["count"] == 1

    over_time = client.get("/stats/over-time").json()
    assert over_time[0]["count"] == 1

    caffeine = client.get("/stats/caffeine").json()
    assert caffeine[0]["caffeine_mg"] == 150


def test_export_json(client):
    monster = make_monster(client)
    mid = monster["id"]
    client.put(f"/monsters/{mid}/review", json={"tried": True, "stars": 5})
    client.post("/logs", json={"monster_id": mid, "situation": "test"})

    resp = client.get("/export/json")
    assert resp.status_code == 200
    bundle = resp.json()
    assert "exported_at" in bundle
    assert len(bundle["monsters"]) == 1
    assert len(bundle["reviews"]) == 1
    assert len(bundle["logs"]) == 1
