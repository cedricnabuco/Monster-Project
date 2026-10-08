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


def test_streak_counts_multiple_consumptions_per_day(client):
    """Streak sums total consumptions within consecutive days (rule 1b)."""
    monster = make_monster(client)
    mid = monster["id"]

    today = datetime.now(timezone.utc)
    yesterday = today - timedelta(days=1)

    # 3 consumptions today, 1 yesterday -> window total = 4.
    for _ in range(3):
        client.post("/logs", json={"monster_id": mid, "consumed_at": today.isoformat()})
    client.post("/logs", json={"monster_id": mid, "consumed_at": yesterday.isoformat()})

    data = client.get("/stats/streaks").json()
    assert data["current_streak"] == 4
    assert data["best_streak"] == 4


def test_streak_empty_day_breaks_sequence(client):
    """A calendar day with no consumption resets the streak."""
    monster = make_monster(client)
    mid = monster["id"]

    today = datetime.now(timezone.utc)
    # today: 1 consumption; a gap day with none; three days ago: 2 consumptions.
    three_days_ago = today - timedelta(days=3)

    client.post("/logs", json={"monster_id": mid, "consumed_at": today.isoformat()})
    for _ in range(2):
        client.post(
            "/logs",
            json={"monster_id": mid, "consumed_at": three_days_ago.isoformat()},
        )

    data = client.get("/stats/streaks").json()
    # Current window is only today (yesterday is empty) -> 1.
    assert data["current_streak"] == 1
    # Best window is the isolated earlier day with 2 consumptions.
    assert data["best_streak"] == 2


def test_streak_current_zero_when_gap_too_large(client):
    """current_streak is 0 when the last consumption is older than yesterday."""
    monster = make_monster(client)
    mid = monster["id"]

    old = datetime.now(timezone.utc) - timedelta(days=5)
    for _ in range(2):
        client.post("/logs", json={"monster_id": mid, "consumed_at": old.isoformat()})

    data = client.get("/stats/streaks").json()
    assert data["current_streak"] == 0
    # Best still reflects the historic window (2 consumptions in one day).
    assert data["best_streak"] == 2


def test_streaks_empty(client):
    """No logs -> both streaks are zero."""
    data = client.get("/stats/streaks").json()
    assert data["current_streak"] == 0
    assert data["best_streak"] == 0


def test_local_day_grouping_for_late_night_brt(client):
    """A late-night BRT consumption groups into its local day, not the UTC day.

    22:30 BRT on 2024-03-01 is 01:30 UTC on 2024-03-02. With the default
    -180min offset, stats must report it on the local day 2024-03-01.
    """
    monster = make_monster(client, caffeine_mg=150)
    mid = monster["id"]

    # 01:30 UTC on 2024-03-02 == 22:30 on 2024-03-01 in BRT (UTC-3).
    utc_stamp = datetime(2024, 3, 2, 1, 30, tzinfo=timezone.utc)
    client.post("/logs", json={"monster_id": mid, "consumed_at": utc_stamp.isoformat()})

    over_time = client.get("/stats/over-time").json()
    assert over_time[0]["day"] == "2024-03-01"

    caffeine = client.get("/stats/caffeine").json()
    assert caffeine[0]["day"] == "2024-03-01"
    assert caffeine[0]["caffeine_mg"] == 150


def test_export_csv(client):
    monster = make_monster(client, name="CSV Monster")
    mid = monster["id"]
    client.put(f"/monsters/{mid}/review", json={"tried": True, "stars": 5, "note": "ok"})
    client.post("/logs", json={"monster_id": mid, "situation": "test"})

    resp = client.get("/export/csv")
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")
    body = resp.text
    assert "# monsters" in body
    assert "# reviews" in body
    assert "# logs" in body
    # data present
    assert "CSV Monster" in body
    assert "test" in body
