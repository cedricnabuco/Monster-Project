"""rename reviews.half_stars -> stars and rescale values (1-10 -> 1-7)

Revision ID: 0003_seven_stars
Revises: 0002_half_stars
Create Date: 2024-01-03 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003_seven_stars"
down_revision: Union[str, None] = "0002_half_stars"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Value transform runs FIRST, while the column is still named `half_stars`
    # (the batch rename below has not executed yet). Linear rescale 1-10 -> 1-7
    # anchored at the extremes (1->1, 10->7): f(x) = (4*x - 1) / 6 + 1, which is
    # round-half-up of (x-1)*2/3 in pure integer arithmetic. Conversion table
    # (x -> f(x)): 1->1, 2->2, 3->2, 4->3, 5->4, 6->4, 7->5, 8->6, 9->6, 10->7
    # (every value lands in 1..7). Integer division floors on both SQLite and
    # Postgres for positive ints; the CAST documents that intent explicitly.
    # `WHERE ... IS NOT NULL` leaves nulls null.
    op.execute(
        "UPDATE reviews SET half_stars = "
        "CAST((4 * half_stars - 1) / 6 AS INTEGER) + 1 "
        "WHERE half_stars IS NOT NULL"
    )
    with op.batch_alter_table("reviews") as batch:
        batch.alter_column(
            "half_stars",
            new_column_name="stars",
            existing_type=sa.Integer(),
            existing_nullable=True,
        )


def downgrade() -> None:
    with op.batch_alter_table("reviews") as batch:
        batch.alter_column(
            "stars",
            new_column_name="half_stars",
            existing_type=sa.Integer(),
            existing_nullable=True,
        )
    # Value transform runs AFTER the rename-back, so it targets the `half_stars`
    # name. Anchored linear inverse 1-7 -> 1-10 (1->1, 7->10):
    # g(y) = (3*y - 2) / 2 + 1, round-half-up of (y-1)*3/2 in integer arithmetic.
    # Conversion table (y -> g(y)): 1->1, 2->3, 3->4, 4->6, 5->7, 6->9, 7->10.
    # The downgrade is lossy (domain compression), but restores the extremes and
    # keeps the proportion. Integer division floors on both SQLite and Postgres.
    # `WHERE ... IS NOT NULL` leaves nulls null.
    op.execute(
        "UPDATE reviews SET half_stars = "
        "CAST((3 * half_stars - 2) / 2 AS INTEGER) + 1 "
        "WHERE half_stars IS NOT NULL"
    )
