"""API tests covering catalog, reviews, logs, ranking, stats, streaks, export."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from tests.conftest import fresh_client, make_monster


def test_health(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_monster_crud(client):
    created = make_monster(client, name="Mango Loco")
    monster_id = created["id"]
    assert created["name"] == "Mango Loco"

    # list
    resp = client.get("/api/monsters")
    assert resp.status_code == 200
    assert len(resp.json()) == 1

    # get
    resp = client.get(f"/api/monsters/{monster_id}")
    assert resp.status_code == 200
    assert resp.json()["id"] == monster_id

    # patch
    resp = client.patch(f"/api/monsters/{monster_id}", json={"color": "#FFFF00"})
    assert resp.status_code == 200
    assert resp.json()["color"] == "#FFFF00"

    # missing
    assert client.get("/api/monsters/9999").status_code == 404


def test_monster_color_hex_validation(client):
    """color must be null or a full #RRGGBB hex string (DevPlan 'color ambíguo').

    - A valid #RRGGBB value is accepted and round-trips.
    - null is accepted.
    - A Portuguese color name (non-hex) is rejected with 422.
    - 3-digit #RGB shorthand is rejected with 422.
    """
    # Accepts #RRGGBB.
    created = make_monster(client, name="Hex Can", color="#FF6A00")
    assert created["color"] == "#FF6A00"

    # Accepts null.
    none_color = make_monster(client, name="No Color", color=None)
    assert none_color["color"] is None

    # Rejects a Portuguese color name.
    resp = client.post("/api/monsters", json={"name": "Nome Cor", "color": "Preto"})
    assert resp.status_code == 422

    # Rejects 3-digit shorthand.
    resp = client.post("/api/monsters", json={"name": "Short Hex", "color": "#f60"})
    assert resp.status_code == 422

    # PATCH is validated too.
    mid = created["id"]
    assert client.patch(f"/api/monsters/{mid}", json={"color": "Verde"}).status_code == 422
    assert client.patch(f"/api/monsters/{mid}", json={"color": "#00ff00"}).status_code == 200


def test_monster_background_image_round_trips(client):
    """background_image persists on create and can be updated/cleared."""
    created = make_monster(
        client,
        name="BG Can",
        background_image="/images/monsters/mango-loco/bg.jpg",
    )
    assert created["background_image"] == "/images/monsters/mango-loco/bg.jpg"

    mid = created["id"]
    resp = client.patch(f"/api/monsters/{mid}", json={"background_image": None})
    assert resp.status_code == 200
    assert resp.json()["background_image"] is None


def test_duplicate_monster_name_conflict(client):
    make_monster(client, name="Ultra White")
    resp = client.post("/api/monsters", json={"name": "Ultra White"})
    assert resp.status_code == 409


def test_review_upsert_and_stars_validation(client):
    monster = make_monster(client)
    mid = monster["id"]

    # reject out-of-range stars (valid range is 1..7)
    assert client.put(f"/api/monsters/{mid}/review", json={"stars": 8}).status_code == 422
    assert client.put(f"/api/monsters/{mid}/review", json={"stars": 0}).status_code == 422

    # create
    resp = client.put(
        f"/api/monsters/{mid}/review", json={"tried": True, "stars": 7, "note": "great"}
    )
    assert resp.status_code == 200
    assert resp.json()["stars"] == 7

    # update (upsert, still 1:1)
    resp = client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 2})
    assert resp.status_code == 200
    assert resp.json()["stars"] == 2

    # fetched review
    resp = client.get(f"/api/monsters/{mid}/review")
    assert resp.status_code == 200
    assert resp.json()["stars"] == 2


def test_consumption_logs_ordering(client):
    monster = make_monster(client)
    mid = monster["id"]

    older = datetime(2024, 1, 1, 8, 0, tzinfo=timezone.utc)
    newer = datetime(2024, 1, 2, 8, 0, tzinfo=timezone.utc)

    client.post(
        "/api/logs",
        json={"monster_id": mid, "situation": "morning", "consumed_at": older.isoformat()},
    )
    client.post(
        "/api/logs",
        json={"monster_id": mid, "situation": "gym", "consumed_at": newer.isoformat()},
    )

    resp = client.get("/api/logs")
    assert resp.status_code == 200
    logs = resp.json()
    assert len(logs) == 2
    # newest first
    assert logs[0]["situation"] == "gym"
    assert logs[1]["situation"] == "morning"

    # unknown monster rejected
    assert client.post("/api/logs", json={"monster_id": 9999}).status_code == 404


def test_ranking_order(client):
    a = make_monster(client, name="A")
    b = make_monster(client, name="B")
    c = make_monster(client, name="C-untried")

    client.put(f"/api/monsters/{a['id']}/review", json={"tried": True, "stars": 4})
    client.put(f"/api/monsters/{b['id']}/review", json={"tried": True, "stars": 7})
    # c has no review -> excluded from ranking

    resp = client.get("/api/monsters/ranking")
    assert resp.status_code == 200
    ranking = resp.json()
    assert [m["name"] for m in ranking] == ["B", "A"]


def test_stats_summary(client):
    monster = make_monster(client, caffeine_mg=160, volume_ml=473)
    mid = monster["id"]
    client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 4})
    # One log overrides the volume, the other falls back to the monster default.
    client.post("/api/logs", json={"monster_id": mid, "situation": "x", "volume_ml": 500})
    client.post("/api/logs", json={"monster_id": mid, "situation": "y"})

    resp = client.get("/api/stats/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_monsters"] == 1
    assert data["total_tried"] == 1
    assert data["total_consumptions"] == 2
    assert data["total_caffeine_mg"] == 320
    # Effective volume: 500 (override) + 473 (monster default) = 973.
    assert data["total_volume_ml"] == 973
    # average_stars uses the integer stars directly (no /2 rescale).
    assert data["average_stars"] == 4.0
    assert data["favorite_monster_id"] == mid


def test_stats_total_volume_fallback_to_zero(client):
    """A monster with no volume_ml and a log with no override contributes 0."""
    monster = make_monster(client)  # make_monster sends no volume_ml -> null
    mid = monster["id"]
    client.post("/api/logs", json={"monster_id": mid, "situation": "x"})

    data = client.get("/api/stats/summary").json()
    assert data["total_volume_ml"] == 0


def test_streaks_two_consecutive_days(client):
    monster = make_monster(client)
    mid = monster["id"]

    today = datetime.now(timezone.utc)
    yesterday = today - timedelta(days=1)

    client.post(
        "/api/logs", json={"monster_id": mid, "consumed_at": yesterday.isoformat()}
    )
    client.post("/api/logs", json={"monster_id": mid, "consumed_at": today.isoformat()})

    resp = client.get("/api/stats/streaks")
    assert resp.status_code == 200
    data = resp.json()
    assert data["current_streak"] == 2
    assert data["best_streak"] == 2


def test_stats_by_monster_and_over_time_and_caffeine(client):
    monster = make_monster(client, caffeine_mg=150)
    mid = monster["id"]
    stamp = datetime(2024, 3, 1, 9, 0, tzinfo=timezone.utc)
    client.post("/api/logs", json={"monster_id": mid, "consumed_at": stamp.isoformat()})

    by_monster = client.get("/api/stats/by-monster").json()
    assert by_monster[0]["count"] == 1

    over_time = client.get("/api/stats/over-time").json()
    assert over_time[0]["count"] == 1

    caffeine = client.get("/api/stats/caffeine").json()
    assert caffeine[0]["caffeine_mg"] == 150


def test_export_json(client):
    monster = make_monster(client)
    mid = monster["id"]
    client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 6})
    client.post("/api/logs", json={"monster_id": mid, "situation": "test"})

    resp = client.get("/api/export/json")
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
        client.post("/api/logs", json={"monster_id": mid, "consumed_at": today.isoformat()})
    client.post("/api/logs", json={"monster_id": mid, "consumed_at": yesterday.isoformat()})

    data = client.get("/api/stats/streaks").json()
    assert data["current_streak"] == 4
    assert data["best_streak"] == 4


def test_streak_empty_day_breaks_sequence(client):
    """A calendar day with no consumption resets the streak."""
    monster = make_monster(client)
    mid = monster["id"]

    today = datetime.now(timezone.utc)
    # today: 1 consumption; a gap day with none; three days ago: 2 consumptions.
    three_days_ago = today - timedelta(days=3)

    client.post("/api/logs", json={"monster_id": mid, "consumed_at": today.isoformat()})
    for _ in range(2):
        client.post(
            "/api/logs",
            json={"monster_id": mid, "consumed_at": three_days_ago.isoformat()},
        )

    data = client.get("/api/stats/streaks").json()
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
        client.post("/api/logs", json={"monster_id": mid, "consumed_at": old.isoformat()})

    data = client.get("/api/stats/streaks").json()
    assert data["current_streak"] == 0
    # Best still reflects the historic window (2 consumptions in one day).
    assert data["best_streak"] == 2


def test_streaks_empty(client):
    """No logs -> both streaks are zero."""
    data = client.get("/api/stats/streaks").json()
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
    client.post("/api/logs", json={"monster_id": mid, "consumed_at": utc_stamp.isoformat()})

    over_time = client.get("/api/stats/over-time").json()
    assert over_time[0]["day"] == "2024-03-01"

    caffeine = client.get("/api/stats/caffeine").json()
    assert caffeine[0]["day"] == "2024-03-01"
    assert caffeine[0]["caffeine_mg"] == 150


def test_export_csv(client):
    monster = make_monster(client, name="CSV Monster")
    mid = monster["id"]
    client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 6, "note": "ok"})
    client.post("/api/logs", json={"monster_id": mid, "situation": "test"})

    resp = client.get("/api/export/csv")
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")
    body = resp.text
    assert "# monsters" in body
    assert "# reviews" in body
    assert "# logs" in body
    # data present
    assert "CSV Monster" in body
    assert "test" in body
    assert "stars" in body


# ──────────────────────── Req 10 regression tests ────────────────────────
def _create_log(client, monster_id, **overrides) -> dict:
    payload = {"monster_id": monster_id, "situation": "orig"}
    payload.update(overrides)
    resp = client.post("/api/logs", json=payload)
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_patch_log_updates_fields(client):
    """10.1 — PATCH updates provided fields and returns 200."""
    monster = make_monster(client)
    log = _create_log(client, monster["id"], situation="before")

    resp = client.patch(f"/api/logs/{log['id']}", json={"situation": "after"})
    assert resp.status_code == 200
    assert resp.json()["situation"] == "after"


def test_patch_log_missing_id(client):
    """10.1 — PATCH on an unknown log id returns 404."""
    resp = client.patch("/api/logs/9999", json={"situation": "x"})
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Log not found"


def test_patch_log_changes_monster(client):
    """1.2 — PATCH can move a log to a different monster."""
    a = make_monster(client, name="A")
    b = make_monster(client, name="B")
    log = _create_log(client, a["id"])

    resp = client.patch(f"/api/logs/{log['id']}", json={"monster_id": b["id"]})
    assert resp.status_code == 200
    assert resp.json()["monster_id"] == b["id"]


def test_patch_log_clears_situation(client):
    """1.4 — PATCH with explicit null clears the (nullable) situation."""
    monster = make_monster(client)
    log = _create_log(client, monster["id"], situation="something")

    resp = client.patch(f"/api/logs/{log['id']}", json={"situation": None})
    assert resp.status_code == 200
    assert resp.json()["situation"] is None


def test_create_log_volume_override_round_trips(client):
    """A log created with volume_ml persists the override; omitting it -> null."""
    monster = make_monster(client, volume_ml=473)
    mid = monster["id"]

    # With an explicit override.
    with_override = _create_log(client, mid, volume_ml=500)
    assert with_override["volume_ml"] == 500
    fetched = next(l for l in client.get("/api/logs").json() if l["id"] == with_override["id"])
    assert fetched["volume_ml"] == 500

    # Without an override -> null (falls back to the monster default elsewhere).
    without = _create_log(client, mid)
    assert without["volume_ml"] is None
    fetched = next(l for l in client.get("/api/logs").json() if l["id"] == without["id"])
    assert fetched["volume_ml"] is None


def test_patch_log_clears_volume_ml(client):
    """PATCH with explicit null clears the (nullable) volume_ml back to null."""
    monster = make_monster(client, volume_ml=473)
    log = _create_log(client, monster["id"], volume_ml=500)
    assert log["volume_ml"] == 500

    resp = client.patch(f"/api/logs/{log['id']}", json={"volume_ml": None})
    assert resp.status_code == 200
    assert resp.json()["volume_ml"] is None


def test_create_log_photo_data_round_trips(client):
    """A log created with photo_data persists it; omitting it -> null."""
    monster = make_monster(client)
    mid = monster["id"]
    photo = "data:image/png;base64,iVBORw0KGgo="

    with_photo = _create_log(client, mid, photo_data=photo)
    assert with_photo["photo_data"] == photo
    fetched = next(l for l in client.get("/api/logs").json() if l["id"] == with_photo["id"])
    assert fetched["photo_data"] == photo

    without = _create_log(client, mid)
    assert without["photo_data"] is None


def test_patch_log_sets_photo_data(client):
    """PATCH can attach a photo to an existing log."""
    monster = make_monster(client)
    log = _create_log(client, monster["id"])
    assert log["photo_data"] is None
    photo = "data:image/png;base64,iVBORw0KGgo="

    resp = client.patch(f"/api/logs/{log['id']}", json={"photo_data": photo})
    assert resp.status_code == 200
    assert resp.json()["photo_data"] == photo


def test_patch_log_clears_photo_data(client):
    """PATCH with explicit null removes the photo (back to null)."""
    monster = make_monster(client)
    photo = "data:image/png;base64,iVBORw0KGgo="
    log = _create_log(client, monster["id"], photo_data=photo)
    assert log["photo_data"] == photo

    resp = client.patch(f"/api/logs/{log['id']}", json={"photo_data": None})
    assert resp.status_code == 200
    assert resp.json()["photo_data"] is None


def test_patch_log_preserves_photo_data_when_omitted(client):
    """PATCH that omits photo_data leaves the existing photo intact."""
    monster = make_monster(client)
    photo = "data:image/png;base64,iVBORw0KGgo="
    log = _create_log(client, monster["id"], photo_data=photo)

    resp = client.patch(f"/api/logs/{log['id']}", json={"situation": "updated"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["situation"] == "updated"
    assert body["photo_data"] == photo


def test_patch_log_negative_volume_rejected(client):
    """volume_ml below 0 -> 422, log unchanged."""
    monster = make_monster(client, volume_ml=473)
    log = _create_log(client, monster["id"], volume_ml=500)

    resp = client.patch(f"/api/logs/{log['id']}", json={"volume_ml": -1})
    assert resp.status_code == 422
    assert client.get("/api/logs").json()[0]["volume_ml"] == 500


def test_patch_log_unknown_monster_leaves_unchanged(client):
    """10.2 — Unknown monster_id → 404 and the log is unchanged."""
    monster = make_monster(client)
    log = _create_log(client, monster["id"], situation="keep")

    resp = client.patch(f"/api/logs/{log['id']}", json={"monster_id": 9999})
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Monster not found"

    fetched = client.get("/api/logs").json()[0]
    assert fetched["monster_id"] == monster["id"]
    assert fetched["situation"] == "keep"


def test_patch_log_situation_too_long(client):
    """1.9 — situation over 500 chars → 422, log unchanged."""
    monster = make_monster(client)
    log = _create_log(client, monster["id"], situation="keep")

    resp = client.patch(f"/api/logs/{log['id']}", json={"situation": "x" * 501})
    assert resp.status_code == 422
    assert client.get("/api/logs").json()[0]["situation"] == "keep"


def test_delete_log(client):
    """10.2 — DELETE removes the log (204), unknown id → 404."""
    monster = make_monster(client)
    log = _create_log(client, monster["id"])

    resp = client.delete(f"/api/logs/{log['id']}")
    assert resp.status_code == 204
    assert client.get("/api/logs").json() == []

    assert client.delete(f"/api/logs/{log['id']}").status_code == 404


def test_delete_monster_status(client):
    """10.3 — DELETE monster → 204; missing → 404; non-integer → 422."""
    monster = make_monster(client)
    assert client.delete(f"/api/monsters/{monster['id']}").status_code == 204
    assert client.delete(f"/api/monsters/{monster['id']}").status_code == 404
    assert client.delete("/api/monsters/not-an-int").status_code == 422


def test_delete_monster_cascade(client):
    """10.4 — Deleting a monster cascades its review and logs."""
    monster = make_monster(client)
    mid = monster["id"]
    client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 4})
    _create_log(client, mid)

    assert client.delete(f"/api/monsters/{mid}").status_code == 204

    # GET /monsters excludes it
    assert all(m["id"] != mid for m in client.get("/api/monsters").json())
    # GET /logs returns none of its logs
    assert all(log["monster_id"] != mid for log in client.get("/api/logs").json())
    # the review is gone
    assert client.get(f"/api/monsters/{mid}/review").status_code == 404


def test_review_stars_boundaries(client):
    """10.5 — 1 and 7 accepted; 0 and 8 rejected (422)."""
    monster = make_monster(client)
    mid = monster["id"]

    assert client.put(f"/api/monsters/{mid}/review", json={"stars": 1}).status_code == 200
    assert client.put(f"/api/monsters/{mid}/review", json={"stars": 7}).status_code == 200
    assert client.put(f"/api/monsters/{mid}/review", json={"stars": 0}).status_code == 422
    assert client.put(f"/api/monsters/{mid}/review", json={"stars": 8}).status_code == 422


def test_stats_by_week(client):
    """10.6 — logs bucket into their ISO week, ascending by week_start_date."""
    monster = make_monster(client)
    mid = monster["id"]
    for stamp in (
        "2024-01-08T15:00:00Z",
        "2024-01-10T15:00:00Z",
        "2024-01-15T15:00:00Z",
    ):
        client.post("/api/logs", json={"monster_id": mid, "consumed_at": stamp})

    resp = client.get("/api/stats/by-week")
    assert resp.status_code == 200
    assert resp.json() == [
        {"week_start_date": "2024-01-08", "count": 2},
        {"week_start_date": "2024-01-15", "count": 1},
    ]


def test_stats_by_week_empty(client):
    """GET /stats/by-week returns [] when there are no logs."""
    assert client.get("/api/stats/by-week").json() == []


# ─────────────── seven-star-rating property & edge tests ───────────────
# These tests build their own isolated client per example via
# ``fresh_client()`` instead of the function-scoped ``client`` fixture, so a
# single @given run cannot leak database state across generated examples.
_PBT_SETTINGS = settings(
    max_examples=50,
    deadline=None,
    suppress_health_check=[HealthCheck.function_scoped_fixture],
)


@_PBT_SETTINGS
@given(stars=st.integers(min_value=1, max_value=7))
def test_prop_review_persistence_round_trip(stars):
    """Property: every valid rating (1..7) persists and reads back unchanged.

    **Feature: seven-star-rating-replace-half-star, Property 1: Round-trip de
    persistência de avaliação**

    For all s in 1..7, PUT /monsters/{id}/review with {tried: true, stars: s}
    returns 200 with stars == s, and a subsequent GET returns the same value.

    **Validates: Requirements 1.1, 1.2**
    """
    with fresh_client() as client:
        mid = make_monster(client)["id"]

        put = client.put(
            f"/api/monsters/{mid}/review", json={"tried": True, "stars": stars}
        )
        assert put.status_code == 200, put.text
        assert put.json()["stars"] == stars

        got = client.get(f"/api/monsters/{mid}/review")
        assert got.status_code == 200
        assert got.json()["stars"] == stars


@_PBT_SETTINGS
@given(stars=st.integers().filter(lambda n: n < 1 or n > 7))
def test_prop_review_rejects_out_of_range(stars):
    """Property: integer ratings outside 1..7 are rejected and not persisted.

    **Feature: seven-star-rating-replace-half-star, Property 2: Rejeição de
    valores fora do intervalo**

    For any integer stars < 1 or > 7, the PUT returns 422 and nothing is
    stored (the review stays absent -> GET returns 404).

    **Validates: Requirements 1.3**
    """
    with fresh_client() as client:
        mid = make_monster(client)["id"]

        resp = client.put(f"/api/monsters/{mid}/review", json={"stars": stars})
        assert resp.status_code == 422

        # Nothing persisted: no review exists for this monster.
        assert client.get(f"/api/monsters/{mid}/review").status_code == 404


@_PBT_SETTINGS
@given(star_values=st.lists(st.integers(min_value=1, max_value=7), min_size=1, max_size=8))
def test_prop_stats_average_is_direct_mean(star_values):
    """Property: average_stars is the plain arithmetic mean of stars (no /2).

    **Feature: seven-star-rating-replace-half-star, Property 4: Média direta de
    estrelas**

    For a non-empty set of reviews, /stats/summary returns
    average_stars == round(mean(stars), 2), using the integer values directly
    without any /2 factor.

    **Validates: Requirements 3.1, 3.2**
    """
    with fresh_client() as client:
        for i, stars in enumerate(star_values):
            mid = make_monster(client, name=f"M{i}")["id"]
            put = client.put(
                f"/api/monsters/{mid}/review", json={"tried": True, "stars": stars}
            )
            assert put.status_code == 200, put.text

        expected = round(sum(star_values) / len(star_values), 2)
        data = client.get("/api/stats/summary").json()
        assert data["average_stars"] == expected


@_PBT_SETTINGS
@given(
    rated=st.lists(st.integers(min_value=1, max_value=7), min_size=1, max_size=6),
    unrated_count=st.integers(min_value=0, max_value=3),
)
def test_prop_ranking_order_non_increasing_unrated_last(rated, unrated_count):
    """Property: ranking is non-increasing by stars with unrated monsters last.

    **Feature: seven-star-rating-replace-half-star, Property 5: Ordenação do
    ranking por estrelas**

    For monsters with varied stars (plus some tried-but-unrated ones), the
    ranking lists rated monsters in non-increasing stars order, followed by the
    unrated monsters at the end.

    **Validates: Requirements 4.1**
    """
    with fresh_client() as client:
        for i, stars in enumerate(rated):
            mid = make_monster(client, name=f"Rated{i:02d}")["id"]
            client.put(
                f"/api/monsters/{mid}/review", json={"tried": True, "stars": stars}
            )
        for j in range(unrated_count):
            mid = make_monster(client, name=f"Unrated{j:02d}")["id"]
            # Tried but no stars -> appears in ranking but unrated.
            client.put(f"/api/monsters/{mid}/review", json={"tried": True})

        ranking = client.get("/api/monsters/ranking").json()
        stars_seq = [m["review"]["stars"] for m in ranking]

        # The rated monsters (non-null) form a non-increasing prefix.
        non_null = [s for s in stars_seq if s is not None]
        assert non_null == sorted(non_null, reverse=True)
        assert sorted(non_null, reverse=True) == sorted(rated, reverse=True)

        # Every unrated (None) entry comes after every rated one.
        first_none = next((k for k, s in enumerate(stars_seq) if s is None), len(stars_seq))
        assert all(s is None for s in stars_seq[first_none:])
        assert all(s is not None for s in stars_seq[:first_none])


def test_review_rejects_non_integer_stars(client):
    """8.5 — a non-integer rating (e.g. 2.5) is rejected with 422.

    **Validates: Requirements 1.4, 8.2**
    """
    monster = make_monster(client)
    mid = monster["id"]

    resp = client.put(f"/api/monsters/{mid}/review", json={"tried": True, "stars": 2.5})
    assert resp.status_code == 422
    # Nothing persisted.
    assert client.get(f"/api/monsters/{mid}/review").status_code == 404


def test_review_extreme_stars_accepted(client):
    """8.5 — the extremes stars=1 and stars=7 are both accepted (200).

    **Validates: Requirements 1.1, 1.2, 8.1**
    """
    low = make_monster(client, name="Low")["id"]
    high = make_monster(client, name="High")["id"]

    r1 = client.put(f"/api/monsters/{low}/review", json={"tried": True, "stars": 1})
    assert r1.status_code == 200
    assert r1.json()["stars"] == 1

    r7 = client.put(f"/api/monsters/{high}/review", json={"tried": True, "stars": 7})
    assert r7.status_code == 200
    assert r7.json()["stars"] == 7


# ─────────────── diary-consumption-photo property tests ───────────────
# Like the seven-star suite above, each example builds its own isolated client
# via ``fresh_client()`` so a single @given run can't leak DB state across
# generated examples. Bumped to 100 examples per the task's minimum.
_PHOTO_PBT_SETTINGS = settings(
    max_examples=100,
    deadline=None,
    suppress_health_check=[HealthCheck.function_scoped_fixture],
)

# base64 alphabet: A-Z a-z 0-9 + / with '=' padding. Generating from this set
# keeps the payload a plausible data URL body while staying well within
# ``MAX_PHOTO_DATA_CHARS`` (2,000,000), so the limit never trips here.
_BASE64_ALPHABET = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/="
)
# A few concrete image MIME subtypes the client may emit; the validator only
# checks the ``data:image/`` prefix, so varying the subtype exercises it.
_IMAGE_SUBTYPES = ("jpeg", "png", "webp", "gif")

_valid_photo_data_urls = st.builds(
    lambda subtype, body: f"data:image/{subtype};base64,{body}",
    st.sampled_from(_IMAGE_SUBTYPES),
    st.text(alphabet=_BASE64_ALPHABET, min_size=0, max_size=256),
)


@_PHOTO_PBT_SETTINGS
@given(photo=_valid_photo_data_urls)
def test_prop_log_photo_data_round_trips(photo):
    """Property: a valid photo data URL persists and reads back unchanged.

    **Feature: diary-consumption-photo, Property 2: Round trip da foto na
    persistência do registro**

    For any valid data URL ``d`` (``data:image/`` prefix, within the size
    limit), creating a log with ``photo_data = d`` and reading it back (both the
    create response and GET /logs) returns ``photo_data == d``; creating a log
    without ``photo_data`` reads back ``None``.

    **Validates: Requirements 2.2, 2.3**
    """
    with fresh_client() as client:
        mid = make_monster(client)["id"]

        # With photo: the create response echoes the exact value...
        created = _create_log(client, mid, photo_data=photo)
        assert created["photo_data"] == photo
        # ...and re-reading via GET /logs returns the same value.
        fetched = next(
            log for log in client.get("/api/logs").json() if log["id"] == created["id"]
        )
        assert fetched["photo_data"] == photo

        # Without photo: the field is null on create and on read-back.
        without = _create_log(client, mid)
        assert without["photo_data"] is None
        fetched_without = next(
            log for log in client.get("/api/logs").json() if log["id"] == without["id"]
        )
        assert fetched_without["photo_data"] is None


# A plausible image data URL body, well within ``MAX_PHOTO_DATA_CHARS`` so the
# size validator never trips while we vary which logs carry a photo.
_gallery_photo_data_urls = st.builds(
    lambda subtype, body: f"data:image/{subtype};base64,{body}",
    st.sampled_from(_IMAGE_SUBTYPES),
    st.text(alphabet=_BASE64_ALPHABET, min_size=0, max_size=128),
)


@_PHOTO_PBT_SETTINGS
@given(
    # One boolean per log: True -> create it with a photo, False -> without.
    has_photo_flags=st.lists(st.booleans(), min_size=0, max_size=12),
    photo=_gallery_photo_data_urls,
)
def test_prop_gallery_contains_only_photo_logs(has_photo_flags, photo):
    """Property 4: the gallery returns exactly the logs that have a photo.

    **Feature: diary-consumption-photo, Property 4: Galeria contém apenas
    registros com foto**

    For any mix of consumption logs (some with a photo, some without), the
    gallery endpoint (``GET /api/stats/photos``) returns:
    (a) exactly as many items as there are logs with a non-null ``photo_data``;
    (b) no item whose ``photo_data`` is null; and
    (c) every log that has a photo (identified by its id).

    **Validates: Requirements 7.3**
    """
    with fresh_client() as client:
        mid = make_monster(client)["id"]

        # Create the logs per the generated flags, tracking which ids got a
        # photo so we can assert the gallery surfaces exactly those.
        photo_log_ids: set[int] = set()
        for has_photo in has_photo_flags:
            if has_photo:
                created = _create_log(client, mid, photo_data=photo)
                photo_log_ids.add(created["id"])
            else:
                _create_log(client, mid)

        resp = client.get("/api/stats/photos")
        assert resp.status_code == 200, resp.text
        gallery = resp.json()

        # (b) No returned item has a null photo_data.
        assert all(item["photo_data"] is not None for item in gallery)

        returned_ids = {item["id"] for item in gallery}
        # (a) The count matches the number of logs created with a photo.
        assert len(gallery) == len(photo_log_ids)
        assert len(returned_ids) == len(photo_log_ids)  # no duplicates
        # (c) Every log with a photo appears, and nothing else does.
        assert returned_ids == photo_log_ids
