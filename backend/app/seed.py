"""Idempotent seed script inserting a handful of real Monster entries.

Run with: python -m app.seed
"""
from __future__ import annotations

from sqlalchemy import select

from app import models
from app.database import SessionLocal

SEED_MONSTERS: list[dict] = [
    {
        "name": "Monster Energy Original (Green)",
        "line": "Original",
        "color": "Green",
        "flavor": "Original energy blend",
        "caffeine_mg": 160,
        "calories": 210,
        "sugar_g": 54,
        "country": "USA",
    },
    {
        "name": "Monster Energy Ultra (White)",
        "line": "Ultra",
        "color": "White",
        "flavor": "Light citrus, zero sugar",
        "caffeine_mg": 150,
        "calories": 10,
        "sugar_g": 0,
        "country": "USA",
    },
    {
        "name": "Monster Mango Loco (Juice)",
        "line": "Juice",
        "color": "Yellow/Orange",
        "flavor": "Mango",
        "caffeine_mg": 160,
        "calories": 190,
        "sugar_g": 44,
        "country": "USA",
    },
    {
        "name": "Monster Juice Pipeline Punch",
        "line": "Juice",
        "color": "Orange",
        "flavor": "Passionfruit, orange & guava",
        "caffeine_mg": 160,
        "calories": 190,
        "sugar_g": 43,
        "country": "USA",
    },
]


def seed() -> int:
    """Insert seed monsters that do not already exist. Returns count inserted."""
    inserted = 0
    with SessionLocal() as db:
        for data in SEED_MONSTERS:
            exists = db.scalar(
                select(models.Monster).where(models.Monster.name == data["name"])
            )
            if exists is None:
                db.add(models.Monster(**data))
                inserted += 1
        db.commit()
    return inserted


if __name__ == "__main__":
    count = seed()
    print(f"Seed complete: {count} monster(s) inserted.")
