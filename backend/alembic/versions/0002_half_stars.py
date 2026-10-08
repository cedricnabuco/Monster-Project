"""rename reviews.stars -> half_stars and transform values (1-5 -> 2-10)

Revision ID: 0002_half_stars
Revises: 0001_initial
Create Date: 2024-01-02 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0002_half_stars"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Value transform runs FIRST, while the column is still named `stars`
    # (the batch rename below has not executed yet). 1-5 -> 2-10; doubling an
    # integer column stays integer. `WHERE ... IS NOT NULL` leaves nulls null.
    op.execute("UPDATE reviews SET stars = stars * 2 WHERE stars IS NOT NULL")
    with op.batch_alter_table("reviews") as batch:
        batch.alter_column(
            "stars",
            new_column_name="half_stars",
            existing_type=sa.Integer(),
            existing_nullable=True,
        )


def downgrade() -> None:
    with op.batch_alter_table("reviews") as batch:
        batch.alter_column(
            "half_stars",
            new_column_name="stars",
            existing_type=sa.Integer(),
            existing_nullable=True,
        )
    # Value transform runs AFTER the rename-back, so it targets the `stars`
    # name. CAST((stars + 1) / 2 AS INTEGER) == ceil(stars / 2) for positive
    # ints (round half up: 7 -> 4, 6 -> 3, 1 -> 1); integer division on both
    # SQLite and Postgres. `WHERE ... IS NOT NULL` leaves nulls null.
    op.execute(
        "UPDATE reviews SET stars = CAST((stars + 1) / 2 AS INTEGER) "
        "WHERE stars IS NOT NULL"
    )
