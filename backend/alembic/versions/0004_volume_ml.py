"""add volume_ml to monsters and consumption_logs

Revision ID: 0004_volume_ml
Revises: 0003_seven_stars
Create Date: 2024-01-04 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0004_volume_ml"
down_revision: Union[str, None] = "0003_seven_stars"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Both columns are nullable. batch_alter_table keeps the ADD COLUMN safe on
    # SQLite (which otherwise can't ALTER in place). The monster column is the
    # product's default can volume; existing rows are backfilled to 473 ml
    # (matching the seed, where every BR can is 473 ml). The log column is a
    # per-log override that falls back to the monster's value when null, so it
    # is intentionally left null on existing rows.
    with op.batch_alter_table("monsters") as batch:
        batch.add_column(sa.Column("volume_ml", sa.Integer(), nullable=True))
    op.execute("UPDATE monsters SET volume_ml = 473 WHERE volume_ml IS NULL")
    with op.batch_alter_table("consumption_logs") as batch:
        batch.add_column(sa.Column("volume_ml", sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("consumption_logs") as batch:
        batch.drop_column("volume_ml")
    with op.batch_alter_table("monsters") as batch:
        batch.drop_column("volume_ml")
