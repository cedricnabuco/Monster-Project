"""Tests for the Onda 4 stats: period windows, bucketing, highlights, heatmap."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from app import crud
from tests.conftest import make_monster


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _log(client, mid: int, when: datetime) -> None:
    resp = client.post(
        "/api/logs", json={"monster_id": mid, "consumed_at": _iso(when)}
    )
    assert resp.status_code == 201, resp.text


# ──────────────────────── period_window / bucket_for ────────────────────────
def test_period_window_lengths():
    today = crud._local_today()
    # week = exactly 7 days including today (today - 6 .. today).
    start, end = crud.period_window("week")
    assert end == today
    assert start == today - timedelta(days=6)

    start, end = crud.period_window("month")
    assert start == today - timedelta(days=29)

    start, end = crud.period_window("90d")
    assert start == today - timedelta(days=89)

    start, end = crud.period_window("180d")
    assert start == today - timedelta(days=179)

    start, end = crud.period_window("year")
    assert start == today - timedelta(days=364)


def test_period_window_all_has_no_lower_bound():
    start, end = crud.period_window("all")
    assert start is None
    assert end == crud._local_today()


def test_bucket_for_mapping():
    assert crud.bucket_for("week") == "day"
    assert crud.bucket_for("month") == "day"
    assert crud.bucket_for("90d") == "week"
    assert crud.bucket_for("180d") == "week"
    assert crud.bucket_for("year") == "month"
    assert crud.bucket_for("all") == "month"


def test_bucket_key_day_week_month():
    d = date(2024, 3, 6)  # a Wednesday
    assert crud._bucket_key(d, "day") == d
    # Monday of that ISO week is 2024-03-04.
    assert crud._bucket_key(d, "week") == date(2024, 3, 4)
    assert crud._bucket_key(d, "month") == date(2024, 3, 1)


# ──────────────────────────── endpoint: period ──────────────────────────────
def test_invalid_period_is_422(client):
    assert client.get("/api/stats/over-time?period=decade").status_code == 422
    assert client.get("/api/stats/summary?period=nope").status_code == 422


def test_summary_respects_period(client):
    monster = make_monster(client, caffeine_mg=100, volume_ml=473)
    mid = monster["id"]
    now = datetime.now(timezone.utc)
    # 2 logs now (within the week), 1 log 60 days ago (outside month/week).
    _log(client, mid, now)
    _log(client, mid, now - timedelta(minutes=5))
    _log(client, mid, now - timedelta(days=60))

    month = client.get("/api/stats/summary?period=month").json()
    assert month["total_consumptions"] == 2
    assert month["total_caffeine_mg"] == 200

    all_ = client.get("/api/stats/summary?period=all").json()
    assert all_["total_consumptions"] == 3


def test_summary_total_tried_is_global_not_windowed(client):
    """Catalog progress (total_tried) is always global, ignoring the period."""
    monster = make_monster(client)
    mid = monster["id"]
    client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 4})
    _log(client, mid, datetime.now(timezone.utc) - timedelta(days=200))

    # Even with an empty week window, total_tried stays 1.
    week = client.get("/api/stats/summary?period=week").json()
    assert week["total_consumptions"] == 0
    assert week["total_tried"] == 1


def test_over_time_buckets_by_month_for_year(client):
    monster = make_monster(client)
    mid = monster["id"]
    now = datetime.now(timezone.utc)
    # Two logs in the current month, one ~40 days ago (previous month-ish).
    _log(client, mid, now)
    _log(client, mid, now - timedelta(days=1))
    _log(client, mid, now - timedelta(days=40))

    points = client.get("/api/stats/over-time?period=year").json()
    # Monthly buckets: every "day" field must be the first of a month.
    assert all(p["day"].endswith("-01") for p in points)
    assert sum(p["count"] for p in points) == 3


def test_over_time_buckets_by_day_for_week(client):
    monster = make_monster(client)
    mid = monster["id"]
    now = datetime.now(timezone.utc)
    _log(client, mid, now)
    _log(client, mid, now - timedelta(days=2))

    points = client.get("/api/stats/over-time?period=week").json()
    assert sum(p["count"] for p in points) == 2
    # Daily buckets keep distinct day keys.
    assert len({p["day"] for p in points}) == 2


# ──────────────────────────── by-monster: color ─────────────────────────────
def test_by_monster_carries_color_and_period(client):
    a = make_monster(client, name="Mango Loco", color="#FF6A00")
    b = make_monster(client, name="Ultra Branco", color="#FFFFFF")
    now = datetime.now(timezone.utc)
    _log(client, a["id"], now)
    _log(client, a["id"], now - timedelta(minutes=1))
    _log(client, b["id"], now - timedelta(days=200))

    month = client.get("/api/stats/by-monster?period=month").json()
    assert len(month) == 1
    assert month[0]["monster_name"] == "Mango Loco"
    assert month[0]["color"] == "#FF6A00"
    assert month[0]["count"] == 2

    all_ = client.get("/api/stats/by-monster?period=all").json()
    names = {r["monster_name"]: r["color"] for r in all_}
    assert names == {"Mango Loco": "#FF6A00", "Ultra Branco": "#FFFFFF"}


# ──────────────────────────── highlights ────────────────────────────────────
def test_highlights_basic_favorite_and_caffeine(client):
    a = make_monster(client, name="Mango Loco", caffeine_mg=100, color="#FF6A00")
    b = make_monster(client, name="Zero Sugar", caffeine_mg=80)
    now = datetime.now(timezone.utc)
    _log(client, a["id"], now)
    _log(client, a["id"], now - timedelta(minutes=1))
    _log(client, b["id"], now - timedelta(minutes=2))

    h = client.get("/api/stats/highlights?period=month").json()
    assert h["total_count"] == 3
    assert h["favorite"]["name"] == "Mango Loco"
    assert h["favorite"]["count"] == 2
    assert h["favorite"]["color"] == "#FF6A00"
    assert h["caffeine_mg"] == 100 + 100 + 80
    assert h["top_day"] is not None
    assert h["top_day"]["count"] == 3


def test_highlights_empty_period_has_no_optionals(client):
    make_monster(client, name="Mango Loco")
    h = client.get("/api/stats/highlights?period=week").json()
    assert h["total_count"] == 0
    assert h["favorite"] is None
    assert h["caffeine_mg"] == 0
    assert h["top_day"] is None
    assert h["rare"] == []
    assert h["debut"] == []
    assert h["international"] == []


def test_highlights_international_flag(client):
    # country != 'Brasil' (or null) consumed in the period shows up.
    intl = make_monster(client, name="Ultra Paradise", country="USA")
    nat = make_monster(client, name="Juice Pipeline", country="Brasil")
    nul = make_monster(client, name="Mystery", country=None)
    now = datetime.now(timezone.utc)
    _log(client, intl["id"], now)
    _log(client, nat["id"], now)
    _log(client, nul["id"], now)

    h = client.get("/api/stats/highlights?period=month").json()
    intl_names = {m["name"] for m in h["international"]}
    assert intl_names == {"Ultra Paradise", "Mystery"}


def test_highlights_rare_is_five_least_consumed_all_time(client):
    """Rare = among the 5 least-consumed cans ever, intersected with period."""
    # Create 6 cans. Give the "popular" one many logs; the other 5 get 1 each.
    popular = make_monster(client, name="Popular")
    rares = [make_monster(client, name=f"Rare {i}") for i in range(5)]
    now = datetime.now(timezone.utc)
    for _ in range(10):
        _log(client, popular["id"], now - timedelta(days=200))  # outside period
    # Each rare consumed once, inside the period.
    for r in rares:
        _log(client, r["id"], now)

    h = client.get("/api/stats/highlights?period=month").json()
    rare_names = {m["name"] for m in h["rare"]}
    # The 5 least-consumed of all time are exactly the 5 rares; all in period.
    assert rare_names == {f"Rare {i}" for i in range(5)}
    assert "Popular" not in rare_names


def test_highlights_debut_first_ever_in_window(client):
    monster = make_monster(client, name="Fresh")
    mid = monster["id"]
    now = datetime.now(timezone.utc)
    # First-ever consumption is today -> a debut this month.
    _log(client, mid, now)
    h = client.get("/api/stats/highlights?period=month").json()
    assert {m["name"] for m in h["debut"]} == {"Fresh"}

    # A can whose first consumption was long ago is NOT a debut this month,
    # even if consumed again today.
    old = make_monster(client, name="Veteran")
    _log(client, old["id"], now - timedelta(days=300))
    _log(client, old["id"], now)
    h2 = client.get("/api/stats/highlights?period=month").json()
    debut_names = {m["name"] for m in h2["debut"]}
    assert "Veteran" not in debut_names
    assert "Fresh" in debut_names


# ──────────────────────────── heatmap ───────────────────────────────────────
def test_heatmap_counts_per_local_day(client):
    monster = make_monster(client)
    mid = monster["id"]
    now = datetime.now(timezone.utc)
    _log(client, mid, now)
    _log(client, mid, now - timedelta(minutes=10))  # same local day
    _log(client, mid, now - timedelta(days=3))

    cells = client.get("/api/stats/heatmap?period=month").json()
    total = sum(c["count"] for c in cells)
    assert total == 3
    # The busiest day has 2.
    assert max(c["count"] for c in cells) == 2


def test_heatmap_respects_period_window(client):
    monster = make_monster(client)
    mid = monster["id"]
    now = datetime.now(timezone.utc)
    _log(client, mid, now)
    _log(client, mid, now - timedelta(days=60))  # outside the week window

    week = client.get("/api/stats/heatmap?period=week").json()
    assert sum(c["count"] for c in week) == 1
    all_ = client.get("/api/stats/heatmap?period=all").json()
    assert sum(c["count"] for c in all_) == 2
