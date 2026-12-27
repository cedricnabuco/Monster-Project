"""Gamification engine (Onda 7, Fase A).

Derives achievement *badges* directly from the stored data on every request —
there is no persistence in this phase. A badge is ``unlocked`` when its
``current`` progress reaches a strictly positive ``target`` (``current >=
target and target > 0``). The unlock *date* (``unlocked_at``) is persisted in
the ``badge_unlocks`` table and reconciled on every read by
:func:`evaluate_gamification` (insert on earn, delete on revoke, never rewrite
while still earned).

Badge catalog (ids are stable slugs, grouped by ``category``):

- ``colecao`` — sourced from ``Review.tried == True``:
    - ``collection-first-sip`` "Primeiro Gole" (target 1)
    - ``collection-explorer`` "Explorador" (target 10)
    - ``collection-completionist`` "Colecionador" (target = número de latas no
      catálogo; catálogo vazio -> target 0, nunca desbloqueável)
    - ``collection-globetrotter`` "Passaporte" (target 3; países distintos e
      não-null entre latas provadas)
    - ``collection-line-<slug>`` — uma por *linha principal* (ver abaixo),
      title "Linha {Nome} completa", current = latas provadas da linha,
      target = total de latas da linha no catálogo.
- ``habito`` — sourced from ``ConsumptionLog`` / streaks:
    - ``habit-logger`` "Diário Ativo" (target 25; total de consumos)
    - ``habit-centurion`` "Centurião" (target 100)
    - ``habit-streak-7`` "Semana Cheia" (target 7; usa best_streak)
    - ``habit-streak-30`` "Mês de Fogo" (target 30)
- ``curadoria`` — sourced from ``Review.stars``:
    - ``curation-critic`` "Crítico" (target 10; latas com stars não-null)
    - ``curation-perfectionist`` "Nota Máxima" (target 1; stars == 7 em >=1 lata)

"Linhas principais" são as N=5 linhas distintas (``Monster.line`` ignorando
null) com MAIS latas no catálogo, desempate estável por nome da linha.
"""
from __future__ import annotations

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app import crud, models, schemas
from app.models import _utcnow

# Number of "main" lines that get their own per-line collection badge.
_MAIN_LINES = 5

CATEGORY_COLECAO = "colecao"
CATEGORY_HABITO = "habito"
CATEGORY_CURADORIA = "curadoria"


def _slugify_line(name: str) -> str:
    """Lowercase a line name and turn spaces into hyphens for a badge slug."""
    return name.strip().lower().replace(" ", "-")


def _main_lines(db: Session) -> list[tuple[str, int]]:
    """Return the top ``_MAIN_LINES`` catalog lines as ``(name, total)`` pairs.

    Ordered by number of cans in the catalog (desc), tie-broken stably by line
    name (asc). ``Monster.line`` nulls are ignored.
    """
    rows = db.execute(
        select(
            models.Monster.line,
            func.count(models.Monster.id).label("total"),
        )
        .where(models.Monster.line.isnot(None))
        .group_by(models.Monster.line)
        .order_by(func.count(models.Monster.id).desc(), models.Monster.line.asc())
        .limit(_MAIN_LINES)
    ).all()
    return [(r.line, int(r.total)) for r in rows]


def _tried_by_line(db: Session) -> dict[str, int]:
    """Map each line name to its number of *tried* cans (Review.tried==true)."""
    rows = db.execute(
        select(
            models.Monster.line,
            func.count(models.Monster.id).label("tried"),
        )
        .join(models.Review, models.Review.monster_id == models.Monster.id)
        .where(models.Monster.line.isnot(None))
        .where(models.Review.tried.is_(True))
        .group_by(models.Monster.line)
    ).all()
    return {r.line: int(r.tried) for r in rows}


def _make_badge(
    *,
    id: str,
    title: str,
    description: str,
    category: str,
    current: int,
    target: int,
) -> schemas.BadgeOut:
    """Build a BadgeOut, clamping ``current`` to ``target`` and guarding target 0.

    ``unlocked`` is only ever true when ``target > 0`` (so an empty catalog's
    completionist, target 0, can never unlock and never divides by zero).
    """
    unlocked = target > 0 and current >= target
    clamped = min(current, target) if target > 0 else 0
    return schemas.BadgeOut(
        id=id,
        title=title,
        description=description,
        category=category,
        current=clamped,
        target=target,
        unlocked=unlocked,
        unlocked_at=None,
    )


def _compute_badges(db: Session) -> list[schemas.BadgeOut]:
    """Compute every badge's progress from the current data (no persistence).

    ``unlocked`` reflects the live rule (``current >= target and target > 0``)
    and ``unlocked_at`` is ``None`` here — the persisted instant is attached by
    :func:`evaluate_gamification` after reconciling against ``badge_unlocks``.
    """
    badges: list[schemas.BadgeOut] = []

    # ── Coleção (fonte: Review.tried == true) ────────────────────────────
    total_catalog = db.scalar(select(func.count(models.Monster.id))) or 0
    total_tried = (
        db.scalar(
            select(func.count(models.Review.id)).where(models.Review.tried.is_(True))
        )
        or 0
    )
    distinct_countries = (
        db.scalar(
            select(func.count(func.distinct(models.Monster.country)))
            .select_from(models.Monster)
            .join(models.Review, models.Review.monster_id == models.Monster.id)
            .where(models.Review.tried.is_(True))
            .where(models.Monster.country.isnot(None))
        )
        or 0
    )

    badges.append(
        _make_badge(
            id="collection-first-sip",
            title="Primeiro Gole",
            description="Prove sua primeira lata.",
            category=CATEGORY_COLECAO,
            current=total_tried,
            target=1,
        )
    )
    badges.append(
        _make_badge(
            id="collection-explorer",
            title="Explorador",
            description="Prove 10 latas diferentes.",
            category=CATEGORY_COLECAO,
            current=total_tried,
            target=10,
        )
    )
    badges.append(
        _make_badge(
            id="collection-completionist",
            title="Colecionador",
            description="Prove todas as latas do catálogo.",
            category=CATEGORY_COLECAO,
            current=total_tried,
            target=total_catalog,
        )
    )
    badges.append(
        _make_badge(
            id="collection-globetrotter",
            title="Passaporte",
            description="Prove latas de 3 países diferentes.",
            category=CATEGORY_COLECAO,
            current=distinct_countries,
            target=3,
        )
    )

    # Per-line "linha completa" badges for the main lines.
    tried_by_line = _tried_by_line(db)
    for name, total in _main_lines(db):
        badges.append(
            _make_badge(
                id=f"collection-line-{_slugify_line(name)}",
                title=f"Linha {name} completa",
                description=f"Prove todas as latas da linha {name}.",
                category=CATEGORY_COLECAO,
                current=tried_by_line.get(name, 0),
                target=total,
            )
        )

    # ── Hábito (fonte: ConsumptionLog + streaks) ─────────────────────────
    total_consumptions = db.scalar(select(func.count(models.ConsumptionLog.id))) or 0
    best_streak = crud.streaks(db).best_streak

    badges.append(
        _make_badge(
            id="habit-logger",
            title="Diário Ativo",
            description="Registre 25 consumos no diário.",
            category=CATEGORY_HABITO,
            current=total_consumptions,
            target=25,
        )
    )
    badges.append(
        _make_badge(
            id="habit-centurion",
            title="Centurião",
            description="Registre 100 consumos no diário.",
            category=CATEGORY_HABITO,
            current=total_consumptions,
            target=100,
        )
    )
    badges.append(
        _make_badge(
            id="habit-streak-7",
            title="Semana Cheia",
            description="Alcance uma sequência de 7.",
            category=CATEGORY_HABITO,
            current=best_streak,
            target=7,
        )
    )
    badges.append(
        _make_badge(
            id="habit-streak-30",
            title="Mês de Fogo",
            description="Alcance uma sequência de 30.",
            category=CATEGORY_HABITO,
            current=best_streak,
            target=30,
        )
    )

    # ── Curadoria (fonte: Review.stars) ──────────────────────────────────
    rated = (
        db.scalar(
            select(func.count(models.Review.id)).where(
                models.Review.stars.isnot(None)
            )
        )
        or 0
    )
    perfect = (
        db.scalar(
            select(func.count(models.Review.id)).where(models.Review.stars == 7)
        )
        or 0
    )

    badges.append(
        _make_badge(
            id="curation-critic",
            title="Crítico",
            description="Avalie 10 latas com nota.",
            category=CATEGORY_CURADORIA,
            current=rated,
            target=10,
        )
    )
    badges.append(
        _make_badge(
            id="curation-perfectionist",
            title="Nota Máxima",
            description="Dê a nota máxima (7) a uma lata.",
            category=CATEGORY_CURADORIA,
            current=perfect,
            target=1,
        )
    )

    return badges


def evaluate_gamification(db: Session) -> list[schemas.BadgeOut]:
    """Compute every badge and reconcile its persisted unlock date.

    The live progress is computed by :func:`_compute_badges`; this function then
    reconciles the ``badge_unlocks`` table inside a single transaction so the
    unlock *date* persists across requests:

    1. Read all existing ``badge_unlocks`` rows into a ``badge_id -> row`` map.
    2. For each badge now ``unlocked`` (``current >= target and target > 0``)
       that has no row -> insert ``BadgeUnlock(badge_id, _utcnow())``.
    3. For each existing row whose badge is no longer unlocked -> delete it
       (revocation). This also covers rows for badges that dropped out of the
       catalog (e.g. a per-line badge that is no longer a main line).
    4. Commit once.

    The returned ``BadgeOut`` objects carry ``unlocked_at`` from the reconciled
    state (the row's instant when present, else ``None``). A row's
    ``unlocked_at`` is never rewritten while the badge stays unlocked, so
    repeated calls are idempotent; re-earning a revoked badge records a new
    instant.
    """
    badges = _compute_badges(db)

    existing = {
        row.badge_id: row for row in db.execute(select(models.BadgeUnlock)).scalars()
    }
    unlocked_ids = {b.id for b in badges if b.unlocked}

    # (insert) newly-earned badges without a persisted row.
    for badge in badges:
        if badge.unlocked and badge.id not in existing:
            db.add(models.BadgeUnlock(badge_id=badge.id, unlocked_at=_utcnow()))

    # (revoke) rows whose badge is no longer unlocked (or no longer exists).
    stale_ids = [bid for bid in existing if bid not in unlocked_ids]
    if stale_ids:
        db.execute(
            delete(models.BadgeUnlock).where(
                models.BadgeUnlock.badge_id.in_(stale_ids)
            )
        )

    db.commit()

    # Re-read the reconciled state and stamp unlocked_at onto the output.
    reconciled = {
        row.badge_id: row.unlocked_at
        for row in db.execute(select(models.BadgeUnlock)).scalars()
    }
    for badge in badges:
        badge.unlocked_at = reconciled.get(badge.id)

    return badges
