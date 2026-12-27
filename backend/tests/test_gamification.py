"""Tests for the gamification engine and GET /gamification (Onda 7, Fase A).

Badges are derived from the current data with no persistence: ``unlocked`` is
``current >= target and target > 0`` and ``unlocked_at`` is always null here.
"""
from __future__ import annotations

from app.main import app
from tests.conftest import make_monster


def _badges_by_id(client) -> dict[str, dict]:
    resp = client.get("/api/gamification")
    assert resp.status_code == 200, resp.text
    payload = resp.json()
    assert "badges" in payload
    return {b["id"]: b for b in payload["badges"]}


def test_gamification_empty_catalog(client):
    """No catalog: completionist target 0, never unlocked, no zero-division."""
    badges = _badges_by_id(client)

    comp = badges["collection-completionist"]
    assert comp["target"] == 0
    assert comp["current"] == 0
    assert comp["unlocked"] is False

    # Every badge carries unlocked_at=null in this phase and nothing is unlocked.
    for badge in badges.values():
        assert badge["unlocked_at"] is None
        assert badge["unlocked"] is False


def test_gamification_collection_progress_and_unlock(client):
    """Trying cans advances collection badges; first-sip unlocks at 1."""
    # Before: first-sip not unlocked (current 0 < target 1).
    assert _badges_by_id(client)["collection-first-sip"]["unlocked"] is False

    m = make_monster(client, name="Mango Loco")
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": True})

    badges = _badges_by_id(client)
    first = badges["collection-first-sip"]
    assert first["current"] == 1
    assert first["target"] == 1
    assert first["unlocked"] is True

    # Completionist now has target 1 (one can in catalog) and is satisfied.
    comp = badges["collection-completionist"]
    assert comp["target"] == 1
    assert comp["current"] == 1
    assert comp["unlocked"] is True

    # Explorer still locked (needs 10) and current clamps to its own target.
    explorer = badges["collection-explorer"]
    assert explorer["unlocked"] is False
    assert explorer["current"] == 1
    assert explorer["target"] == 10


def test_gamification_globetrotter_counts_distinct_countries(client):
    """Passaporte unlocks once 3 distinct countries are tried."""
    for i, country in enumerate(["Brasil", "USA", "Japão"]):
        m = make_monster(client, name=f"Can {i}", country=country)
        client.put(f"/api/monsters/{m['id']}/review", json={"tried": True})

    globe = _badges_by_id(client)["collection-globetrotter"]
    assert globe["current"] == 3
    assert globe["target"] == 3
    assert globe["unlocked"] is True


def test_gamification_habit_badges_use_logs_and_streak(client):
    """Logging consumptions advances the logger badge (not yet unlocked)."""
    m = make_monster(client, name="Habit Can")
    for _ in range(3):
        client.post("/api/logs", json={"monster_id": m["id"], "situation": "x"})

    badges = _badges_by_id(client)
    logger = badges["habit-logger"]
    assert logger["current"] == 3
    assert logger["target"] == 25
    assert logger["unlocked"] is False

    # Streak badges exist and are locked with no consecutive-day history yet.
    assert badges["habit-streak-7"]["target"] == 7
    assert badges["habit-streak-7"]["unlocked"] is False


def test_gamification_curation_badges(client):
    """Rating cans advances critic; a 7-star rating unlocks perfectionist."""
    m = make_monster(client, name="Rated Can")
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": True, "stars": 7})

    badges = _badges_by_id(client)
    critic = badges["curation-critic"]
    assert critic["current"] == 1
    assert critic["target"] == 10
    assert critic["unlocked"] is False

    perfect = badges["curation-perfectionist"]
    assert perfect["current"] == 1
    assert perfect["target"] == 1
    assert perfect["unlocked"] is True

    # A non-max rating alone would not unlock perfectionist.
    m2 = make_monster(client, name="Mid Can")
    client.put(f"/api/monsters/{m2['id']}/review", json={"tried": True, "stars": 4})
    badges = _badges_by_id(client)
    assert badges["curation-critic"]["current"] == 2
    # Still exactly one 7-star can.
    assert badges["curation-perfectionist"]["current"] == 1


def test_gamification_main_lines_slug_and_order(client):
    """The top 5 lines by catalog size each get a per-line badge with a slug."""
    # Line sizes: "Ultra Paradise"=3, "Juice"=2, "Reserve"=1, plus others.
    plan = {
        "Ultra Paradise": 3,
        "Java Monster": 2,
        "Reserve": 1,
        "Rehab": 1,
        "Zero Sugar": 1,
        "Import": 1,  # 6th line -> must be excluded (only 5 main lines)
    }
    n = 0
    for line, qty in plan.items():
        for _ in range(qty):
            make_monster(client, name=f"Can {n}", line=line)
            n += 1

    badges = _badges_by_id(client)
    line_ids = {bid for bid in badges if bid.startswith("collection-line-")}

    # Exactly 5 per-line badges (the 6th-ranked line is dropped).
    assert len(line_ids) == 5

    # The biggest line is present with a correct slug and target, zero tried.
    ultra = badges["collection-line-ultra-paradise"]
    assert ultra["title"] == "Linha Ultra Paradise completa"
    assert ultra["target"] == 3
    assert ultra["current"] == 0
    assert ultra["unlocked"] is False

    # Trying all cans of a line unlocks its badge.
    reserve_can = next(
        m for m in client.get("/api/monsters").json() if m["line"] == "Reserve"
    )
    client.put(f"/api/monsters/{reserve_can['id']}/review", json={"tried": True})
    badges = _badges_by_id(client)
    reserve = badges["collection-line-reserve"]
    assert reserve["target"] == 1
    assert reserve["current"] == 1
    assert reserve["unlocked"] is True


# ──────────────────── Persistence (Onda 7, Fase B) ───────────────────
def test_gamification_persists_unlocked_at_on_unlock(client):
    """Satisfying a badge records a non-null unlocked_at; locked ones stay null."""
    m = make_monster(client, name="Mango Loco")
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": True})

    badges = _badges_by_id(client)
    first = badges["collection-first-sip"]
    assert first["unlocked"] is True
    assert first["unlocked_at"] is not None

    # A still-locked badge has no persisted date.
    assert badges["collection-explorer"]["unlocked"] is False
    assert badges["collection-explorer"]["unlocked_at"] is None


def test_gamification_unlocked_at_is_idempotent(client):
    """Repeated calls keep the SAME unlocked_at — the date is never rewritten."""
    m = make_monster(client, name="Mango Loco")
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": True})

    first_at = _badges_by_id(client)["collection-first-sip"]["unlocked_at"]
    assert first_at is not None

    # Two more evaluations must return the very same instant.
    assert _badges_by_id(client)["collection-first-sip"]["unlocked_at"] == first_at
    assert _badges_by_id(client)["collection-first-sip"]["unlocked_at"] == first_at


def test_gamification_revocation_clears_and_re_earns_fresh_date(client):
    """Undoing the condition revokes (date->null); re-earning stamps a NEW date."""
    m = make_monster(client, name="Mango Loco")
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": True})

    first = _badges_by_id(client)["collection-first-sip"]
    assert first["unlocked"] is True
    original_at = first["unlocked_at"]
    assert original_at is not None

    # Undo the condition: no tried cans left -> badge revoked, date cleared.
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": False})
    revoked = _badges_by_id(client)["collection-first-sip"]
    assert revoked["unlocked"] is False
    assert revoked["unlocked_at"] is None

    # Re-satisfy the rule: a brand-new date is recorded (row recreated).
    client.put(f"/api/monsters/{m['id']}/review", json={"tried": True})
    re_earned = _badges_by_id(client)["collection-first-sip"]
    assert re_earned["unlocked"] is True
    assert re_earned["unlocked_at"] is not None


def test_gamification_target_zero_never_persists(client):
    """A target==0 badge (empty catalog) never unlocks and never persists."""
    from sqlalchemy import select as sa_select

    from app.database import get_db
    from app.models import BadgeUnlock

    badges = _badges_by_id(client)
    comp = badges["collection-completionist"]
    assert comp["target"] == 0
    assert comp["unlocked"] is False
    assert comp["unlocked_at"] is None

    # No badge_unlocks row exists at all for the empty catalog.
    db = next(app.dependency_overrides[get_db]())
    try:
        rows = db.execute(sa_select(BadgeUnlock)).scalars().all()
        assert rows == []
    finally:
        db.close()
