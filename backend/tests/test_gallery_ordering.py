"""Property-based test for the gallery ordering.

Feature: diary-consumption-photo. Covers Property 5 of the design: for any set
of consumption logs that carry a photo, the sequence returned by the gallery
endpoint (``GET /api/stats/photos``) is non-increasing in ``consumed_at`` — each
item's ``consumed_at`` is greater than or equal to the next item's.
"""
from __future__ import annotations

from datetime import datetime, timezone

from hypothesis import given, settings
from hypothesis import strategies as st

from tests.conftest import fresh_client, make_monster

# A tiny 1x1 PNG data URL — a valid ``data:image/...`` value that passes the
# backend prefix/size validation. The exact pixels are irrelevant; ordering is
# driven solely by ``consumed_at``.
_PHOTO_DATA_URL = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)

# Distinct UTC instants, generated as whole-second POSIX timestamps so the
# round-trip through ISO-8601 and the DB preserves the exact value. The window
# spans a few years around 2020 — large enough for many orderings, bounded so
# generation stays cheap.
_MIN_TS = int(datetime(2018, 1, 1, tzinfo=timezone.utc).timestamp())
_MAX_TS = int(datetime(2024, 1, 1, tzinfo=timezone.utc).timestamp())

# A shuffled, duplicate-free set of timestamps. ``unique_by`` guarantees that no
# two logs share a ``consumed_at``, and the list is otherwise free to arrive in
# any order, so the endpoint — not the generator — is what must impose the sort.
_timestamp_lists = st.lists(
    st.integers(min_value=_MIN_TS, max_value=_MAX_TS),
    min_size=1,
    max_size=12,
    unique=True,
)

# Pure DB/HTTP round-trip per example; keep the budget modest but well above the
# design's floor of 100 iterations.
_PBT_SETTINGS = settings(max_examples=120, deadline=None)


@_PBT_SETTINGS
@given(timestamps=_timestamp_lists)
def test_prop_gallery_is_newest_first(timestamps: list[int]) -> None:
    """Property 5: the gallery is non-increasing in ``consumed_at``.

    Create several photo-carrying logs under one monster, at the generated
    instants fed in arbitrary order, then assert ``GET /api/stats/photos``
    returns them newest-first (each item's ``consumed_at`` >= the next item's).

    **Validates: Requirements 5.2, 7.1**
    """
    with fresh_client() as client:
        monster = make_monster(client)
        mid = monster["id"]

        for ts in timestamps:
            consumed_at = datetime.fromtimestamp(ts, tz=timezone.utc)
            resp = client.post(
                "/api/logs",
                json={
                    "monster_id": mid,
                    "consumed_at": consumed_at.isoformat(),
                    "photo_data": _PHOTO_DATA_URL,
                },
            )
            assert resp.status_code == 201, resp.text

        resp = client.get("/api/stats/photos")
        assert resp.status_code == 200, resp.text
        photos = resp.json()

        # Every generated log carries a photo, so all of them must surface.
        assert len(photos) == len(timestamps)

        returned = [datetime.fromisoformat(item["consumed_at"]) for item in photos]
        for earlier, later in zip(returned, returned[1:]):
            assert earlier >= later, (
                f"gallery out of order: {earlier.isoformat()} precedes "
                f"{later.isoformat()} but should be newest-first"
            )
