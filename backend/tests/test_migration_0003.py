"""Tests for migration 0003_seven_stars: rescale half_stars (1-10) -> stars (1-7).

Covers spec tasks 2.2 and 2.3 of `seven-star-rating-replace-half-star`:

- 2.2 — property test of the pure rescale formula f(x) = (4*x - 1) // 6 + 1.
- 2.3 — example table of the upgrade/downgrade conversions AND an end-to-end
  run of the real Alembic 0003 migration against a disposable temp SQLite DB.

Approach / rationale
--------------------
The rescale logic lives inline in the migration's SQL (by design — see
design.md, which deliberately keeps the integer-division formula in the SQL so
it stays dialect-aware without a Python helper). We therefore test it two ways
without changing any production code:

* For the *formula* property (2.2) we mirror the exact integer-arithmetic
  expression `CAST((4*x - 1) / 6 AS INTEGER) + 1` as a pure Python function
  `upgrade_rescale`. Python's `//` floors for positive operands just like the
  SQL integer division used by SQLite/Postgres, so the Python mirror produces
  identical results across the 1..10 domain.

* For the *migration itself* (2.3) we drive the real Alembic migration against a
  throwaway temp-file SQLite database. We NEVER touch the dev/prod DB: the
  database URL is pointed at a `tempfile`-created path for the duration of the
  test and the file is deleted afterwards.
"""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from sqlalchemy import create_engine, inspect, text

try:
    from hypothesis import given, settings as hyp_settings
    from hypothesis import strategies as st

    _HAS_HYPOTHESIS = True
except ImportError:  # pragma: no cover - fallback when hypothesis is absent
    _HAS_HYPOTHESIS = False


# ─────────────────────── pure mirror of the migration SQL ───────────────────
def upgrade_rescale(x: int) -> int:
    """Mirror of the upgrade SQL: CAST((4*x - 1) / 6 AS INTEGER) + 1.

    Python `//` floors for positive x, matching SQLite/Postgres integer
    division for positive integers.
    """
    return (4 * x - 1) // 6 + 1


def downgrade_rescale(y: int) -> int:
    """Mirror of the downgrade SQL: CAST((3*y - 2) / 2 AS INTEGER) + 1."""
    return (3 * y - 2) // 2 + 1


# Expected conversion tables straight from the design document.
UPGRADE_TABLE = {1: 1, 2: 2, 3: 2, 4: 3, 5: 4, 6: 4, 7: 5, 8: 6, 9: 6, 10: 7}
DOWNGRADE_TABLE = {1: 1, 2: 3, 3: 4, 4: 6, 5: 7, 6: 9, 7: 10}


# ──────────────────────────── Task 2.2 — property ───────────────────────────
def _assert_upgrade_formula_properties() -> None:
    """Property 3 invariants over the full integer domain 1..10.

    Checks domain containment and the anchored endpoints for every x, then the
    NON-decreasing (not strict) monotonicity across the ordered domain.
    """
    for x in range(1, 11):
        y = upgrade_rescale(x)
        assert isinstance(y, int)
        assert 1 <= y <= 7, f"f({x})={y} escaped domain 1..7"
    assert upgrade_rescale(1) == 1
    assert upgrade_rescale(10) == 7

    # Monotonically NON-decreasing (repeats like f(2)==f(3)==2 are allowed).
    values = [upgrade_rescale(x) for x in range(1, 11)]
    for prev, curr in zip(values, values[1:]):
        assert curr >= prev, f"formula not non-decreasing: {values}"


if _HAS_HYPOTHESIS:

    @hyp_settings(max_examples=200)
    @given(x=st.integers(min_value=1, max_value=10))
    def test_upgrade_formula_in_domain(x: int) -> None:
        """**Feature: seven-star-rating-replace-half-star, Property 3: Reescala
        proporcional preserva domínio e ordem**

        For every integer x in 1..10, f(x) = (4*x - 1) // 6 + 1 is an integer in
        1..7. Monotonicity and the anchored endpoints are asserted alongside.

        **Validates: Requirements 2.2, 2.3, 2.4, 2.5**
        """
        y = upgrade_rescale(x)
        assert isinstance(y, int)
        assert 1 <= y <= 7
        # Non-decreasing vs the previous point in the domain (not strict).
        if x > 1:
            assert y >= upgrade_rescale(x - 1)
        # Anchored endpoints.
        if x == 1:
            assert y == 1
        if x == 10:
            assert y == 7

    def test_upgrade_formula_properties_full_domain() -> None:
        """Deterministic sweep complementing the generated cases (Property 3)."""
        _assert_upgrade_formula_properties()

else:  # pragma: no cover - exercised only when hypothesis is unavailable

    def test_upgrade_formula_properties_full_domain() -> None:
        """**Feature: seven-star-rating-replace-half-star, Property 3: Reescala
        proporcional preserva domínio e ordem**

        Deterministic sweep over the whole 1..10 domain (no hypothesis).

        **Validates: Requirements 2.2, 2.3, 2.4, 2.5**
        """
        _assert_upgrade_formula_properties()


# ───────────────────── Task 2.3 — conversion-table examples ─────────────────
def test_upgrade_conversion_table() -> None:
    """Upgrade 1-10 -> [1,2,2,3,4,4,5,6,6,7] (Req 2.2, 2.3, 2.4, 2.5)."""
    produced = [upgrade_rescale(x) for x in range(1, 11)]
    assert produced == [1, 2, 2, 3, 4, 4, 5, 6, 6, 7]
    assert produced == [UPGRADE_TABLE[x] for x in range(1, 11)]


def test_downgrade_conversion_table() -> None:
    """Downgrade 1-7 -> [1,3,4,6,7,9,10] (inverse mapping)."""
    produced = [downgrade_rescale(y) for y in range(1, 8)]
    assert produced == [1, 3, 4, 6, 7, 9, 10]
    assert produced == [DOWNGRADE_TABLE[y] for y in range(1, 8)]


# ─────────────────── Task 2.3 — real migration on a temp DB ─────────────────
def _alembic_config(db_url: str):
    """Build an Alembic Config bound to a throwaway database URL.

    `alembic/env.py` reads `app.config.settings.DATABASE_URL` at run time, so we
    patch that attribute (done by the fixture caller) rather than relying solely
    on the ini value. We still set `script_location` to the repo's alembic dir.
    """
    from alembic.config import Config

    backend_root = Path(__file__).resolve().parents[1]
    cfg = Config()
    cfg.set_main_option("script_location", str(backend_root / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)
    return cfg


@pytest.fixture()
def temp_db(monkeypatch):
    """A disposable file-based SQLite DB; never the dev/prod database.

    Yields the sqlalchemy URL. Patches the app settings so env.py targets this
    temp DB, and removes the file afterwards.
    """
    fd, path = tempfile.mkstemp(suffix=".db", prefix="mig0003_test_")
    os.close(fd)
    db_url = f"sqlite:///{path}"

    # Point the app settings (read by alembic/env.py) at the temp DB.
    import app.config as app_config

    monkeypatch.setattr(app_config.settings, "DATABASE_URL", db_url, raising=False)

    try:
        yield db_url
    finally:
        engine_file = Path(path)
        # Best-effort cleanup of the temp artifacts.
        for p in (engine_file,):
            try:
                p.unlink()
            except FileNotFoundError:
                pass


def _column_names(engine, table: str) -> set[str]:
    return {col["name"] for col in inspect(engine).get_columns(table)}


def test_migration_0003_upgrade_rescales_and_renames(temp_db) -> None:
    """End-to-end 0003 run on a temp DB (Req 2.1, 2.3, 2.4, 2.5, 2.6).

    - Migrate to 0002 so the legacy `half_stars` column exists.
    - Insert one review per half_stars value 1..10.
    - Upgrade to 0003: column must become `stars`, values rescaled per table.
    - Downgrade back to 0002: column name must revert to `half_stars`.
    """
    from alembic import command

    cfg = _alembic_config(temp_db)
    engine = create_engine(temp_db)

    try:
        # Base schema up to the half_stars state.
        command.upgrade(cfg, "0002_half_stars")

        cols = _column_names(engine, "reviews")
        assert "half_stars" in cols
        assert "stars" not in cols

        # Seed one monster + one review per half_stars value 1..10.
        with engine.begin() as conn:
            for x in range(1, 11):
                conn.execute(
                    text(
                        "INSERT INTO monsters (name, created_at) "
                        "VALUES (:name, :created_at)"
                    ),
                    {"name": f"M{x}", "created_at": "2024-01-01T00:00:00+00:00"},
                )
                monster_id = conn.execute(
                    text("SELECT id FROM monsters WHERE name = :name"),
                    {"name": f"M{x}"},
                ).scalar_one()
                conn.execute(
                    text(
                        "INSERT INTO reviews "
                        "(monster_id, tried, half_stars, updated_at) "
                        "VALUES (:mid, 1, :hs, :updated_at)"
                    ),
                    {
                        "mid": monster_id,
                        "hs": x,
                        "updated_at": "2024-01-01T00:00:00+00:00",
                    },
                )
            # A null-rated review must survive untouched.
            conn.execute(
                text(
                    "INSERT INTO monsters (name, created_at) "
                    "VALUES ('Mnull', '2024-01-01T00:00:00+00:00')"
                )
            )
            null_mid = conn.execute(
                text("SELECT id FROM monsters WHERE name = 'Mnull'")
            ).scalar_one()
            conn.execute(
                text(
                    "INSERT INTO reviews (monster_id, tried, half_stars, updated_at) "
                    "VALUES (:mid, 0, NULL, '2024-01-01T00:00:00+00:00')"
                ),
                {"mid": null_mid},
            )

        # Run the migration under test.
        command.upgrade(cfg, "0003_seven_stars")

        cols = _column_names(engine, "reviews")
        assert "stars" in cols, "0003 upgrade did not rename to `stars`"
        assert "half_stars" not in cols, "legacy column should be gone"

        # Every seeded value must be rescaled per the design table.
        with engine.connect() as conn:
            rows = conn.execute(
                text(
                    "SELECT m.name, r.stars FROM reviews r "
                    "JOIN monsters m ON m.id = r.monster_id "
                    "ORDER BY m.name"
                )
            ).all()
        rescaled = {name: stars for name, stars in rows}
        for x in range(1, 11):
            assert rescaled[f"M{x}"] == UPGRADE_TABLE[x], (
                f"half_stars {x} -> {rescaled[f'M{x}']}, "
                f"expected {UPGRADE_TABLE[x]}"
            )
        # Null stayed null; every non-null landed in 1..7.
        assert rescaled["Mnull"] is None
        assert all(1 <= v <= 7 for v in rescaled.values() if v is not None)

        # Downgrade reverts the column name back to half_stars (Req 2.6).
        command.downgrade(cfg, "0002_half_stars")
        cols = _column_names(engine, "reviews")
        assert "half_stars" in cols, "downgrade did not revert column name"
        assert "stars" not in cols
    finally:
        engine.dispose()
