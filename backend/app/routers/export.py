"""Data export endpoints (full backup bundle)."""
from __future__ import annotations

import csv
import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import crud, schemas
from app.database import get_db

router = APIRouter(prefix="/export", tags=["export"])


@router.get("/json", response_model=schemas.ExportBundle)
def export_json(db: Session = Depends(get_db)) -> schemas.ExportBundle:
    return schemas.ExportBundle(
        exported_at=datetime.now(timezone.utc),
        monsters=crud.list_monsters(db),
        reviews=crud.all_reviews(db),
        logs=crud.all_logs(db),
    )


def _isoformat(value: datetime | None) -> str:
    """Render a datetime as a UTC-aware ISO string for the CSV export.

    Mirrors the Pydantic serialization fix: SQLite drops tzinfo on read, so a
    naive value is treated as UTC (it is stored in UTC) and rendered with an
    explicit offset, keeping CSV timestamps consistent with the JSON/API fields.
    """
    if value is None:
        return ""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    else:
        value = value.astimezone(timezone.utc)
    return value.isoformat()


def _build_csv(db: Session) -> str:
    """Render all data as a single CSV with three clearly-labelled sections.

    Each section starts with a ``# <section>`` marker line followed by its
    header row, then its data rows, separated by a blank line. The ``csv``
    module handles quoting/escaping of values.
    """
    buffer = io.StringIO()
    writer = csv.writer(buffer)

    # ── Monsters ──
    writer.writerow(["# monsters"])
    writer.writerow(
        [
            "id",
            "name",
            "line",
            "color",
            "flavor",
            "caffeine_mg",
            "calories",
            "sugar_g",
            "country",
            "photo_url",
            "created_at",
        ]
    )
    for m in crud.list_monsters(db):
        writer.writerow(
            [
                m.id,
                m.name,
                m.line or "",
                m.color or "",
                m.flavor or "",
                m.caffeine_mg if m.caffeine_mg is not None else "",
                m.calories if m.calories is not None else "",
                m.sugar_g if m.sugar_g is not None else "",
                m.country or "",
                m.photo_url or "",
                _isoformat(m.created_at),
            ]
        )

    # ── Reviews ──
    writer.writerow([])
    writer.writerow(["# reviews"])
    writer.writerow(["id", "monster_id", "tried", "stars", "note", "updated_at"])
    for r in crud.all_reviews(db):
        writer.writerow(
            [
                r.id,
                r.monster_id,
                r.tried,
                r.stars if r.stars is not None else "",
                r.note or "",
                _isoformat(r.updated_at),
            ]
        )

    # ── Logs ──
    writer.writerow([])
    writer.writerow(["# logs"])
    writer.writerow(["id", "monster_id", "consumed_at", "situation", "created_at"])
    for log in crud.all_logs(db):
        writer.writerow(
            [
                log.id,
                log.monster_id,
                _isoformat(log.consumed_at),
                log.situation or "",
                _isoformat(log.created_at),
            ]
        )

    return buffer.getvalue()


@router.get("/csv")
def export_csv(db: Session = Depends(get_db)) -> StreamingResponse:
    content = _build_csv(db)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    filename = f"monster-export-{stamp}.csv"
    return StreamingResponse(
        iter([content]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
