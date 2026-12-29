"""Property-based tests for the ``photo_data`` prefix validation.

Feature: diary-consumption-photo. Covers Property 3 of the design: any non-null
string that does not start with ``data:image/`` (and is within the size limit)
is rejected by the consumption-log create/update schemas.
"""
from __future__ import annotations

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from pydantic import ValidationError

from app.config import settings as app_settings
from app.schemas import ConsumptionLogCreate, ConsumptionLogUpdate

_PHOTO_DATA_PREFIX = "data:image/"

# Pure, in-process schema validation — no DB, no fixtures — so a generous
# example budget is cheap. The design asks for at least 100 iterations.
_PBT_SETTINGS = settings(max_examples=200, deadline=None)


def _within_limit(value: str) -> bool:
    """The generated example must stay inside the accepted size window.

    Length must not exceed ``MAX_PHOTO_DATA_CHARS``; otherwise the schema could
    reject for the wrong reason (size, not prefix), which this property does
    not intend to exercise.
    """
    return len(value) <= app_settings.MAX_PHOTO_DATA_CHARS


# Non-null text that does NOT carry the forbidden image prefix and stays within
# the size limit. ``assume`` is enforced structurally by the ``.filter`` so we
# never waste examples on strings that are legitimately accepted.
_non_image_strings = (
    st.text(min_size=0, max_size=256)
    .filter(lambda s: not s.startswith(_PHOTO_DATA_PREFIX))
    .filter(_within_limit)
)


@_PBT_SETTINGS
@given(value=_non_image_strings)
def test_prop_create_rejects_non_image_photo_data(value: str) -> None:
    """Property 3: ``ConsumptionLogCreate`` rejects non-image ``photo_data``.

    For any non-null string without the ``data:image/`` prefix (within the size
    limit), constructing the create schema raises a Pydantic ``ValidationError``
    (which FastAPI surfaces as HTTP 422).

    **Validates: Requirements 2.5**
    """
    assert not value.startswith(_PHOTO_DATA_PREFIX)
    with pytest.raises(ValidationError):
        ConsumptionLogCreate(monster_id=1, photo_data=value)


@_PBT_SETTINGS
@given(value=_non_image_strings)
def test_prop_update_rejects_non_image_photo_data(value: str) -> None:
    """Property 3: ``ConsumptionLogUpdate`` rejects non-image ``photo_data``.

    Same rule as the create schema, applied to the update schema.

    **Validates: Requirements 2.5**
    """
    assert not value.startswith(_PHOTO_DATA_PREFIX)
    with pytest.raises(ValidationError):
        ConsumptionLogUpdate(monster_id=1, photo_data=value)
