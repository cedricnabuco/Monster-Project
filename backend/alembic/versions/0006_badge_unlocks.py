"""add badge_unlocks table (gamification unlock dates, Onda 7, Fase B)

Revision ID: 0006_badge_unlocks
Revises: 0005_background_image_and_hex_color
Create Date: 2024-01-06 00:00:00.000000

Persists *when* each gamification badge was first unlocked. One row per
unlocked badge, keyed by the engine's stable ``badge_id`` slug (unique).
The gamification engine reconciles this table on every read: inserting a row
when a badge is newly earned and deleting it when the condition stops holding
(revocation), never rewriting ``unlocked_at`` of an existing row (idempotency).
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0006_badge_unlocks"
down_revision: Union[str, None] = "0005_background_image_and_hex_color"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "badge_unlocks",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("badge_id", sa.String(length=80), nullable=False),
        sa.Column("unlocked_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("badge_id", name="uq_badge_unlocks_badge_id"),
    )
    op.create_index(
        "ix_badge_unlocks_badge_id", "badge_unlocks", ["badge_id"], unique=True
    )


def downgrade() -> None:
    op.drop_index("ix_badge_unlocks_badge_id", table_name="badge_unlocks")
    op.drop_table("badge_unlocks")
