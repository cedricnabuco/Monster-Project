"""profiles groundwork: profiles table + nullable profile_id on reviews/logs

Creates a `profiles` table, adds a nullable `profile_id` FK to `reviews` and
`consumption_logs`, seeds a single default profile, and backfills existing rows
to it. No API change — this only prepares the data model for a future
Netflix-style profile selector.

Revision ID: 0003_profiles_groundwork
Revises: 0002_consumption_log_photo
Create Date: 2026-10-04 00:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003_profiles_groundwork"
down_revision: Union[str, None] = "0002_consumption_log_photo"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "profiles",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("color", sa.String(length=40), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )

    # Seed a default profile and capture its id for the backfill.
    profiles = sa.table(
        "profiles",
        sa.column("id", sa.Integer),
        sa.column("name", sa.String),
        sa.column("color", sa.String),
        sa.column("created_at", sa.DateTime(timezone=True)),
    )
    conn = op.get_bind()
    conn.execute(
        profiles.insert().values(
            name="Eu", color="#39FF14", created_at=sa.func.now()
        )
    )
    default_id = conn.execute(
        sa.select(profiles.c.id).where(profiles.c.name == "Eu")
    ).scalar_one()

    # Add nullable FK columns (batch mode for SQLite compatibility).
    with op.batch_alter_table("reviews") as batch_op:
        batch_op.add_column(sa.Column("profile_id", sa.Integer(), nullable=True))
        batch_op.create_index("ix_reviews_profile_id", ["profile_id"])
        batch_op.create_foreign_key(
            "fk_reviews_profile_id",
            "profiles",
            ["profile_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("consumption_logs") as batch_op:
        batch_op.add_column(sa.Column("profile_id", sa.Integer(), nullable=True))
        batch_op.create_index("ix_consumption_logs_profile_id", ["profile_id"])
        batch_op.create_foreign_key(
            "fk_consumption_logs_profile_id",
            "profiles",
            ["profile_id"],
            ["id"],
            ondelete="SET NULL",
        )

    # Backfill existing rows to the default profile.
    conn.execute(sa.text("UPDATE reviews SET profile_id = :pid"), {"pid": default_id})
    conn.execute(
        sa.text("UPDATE consumption_logs SET profile_id = :pid"), {"pid": default_id}
    )


def downgrade() -> None:
    with op.batch_alter_table("consumption_logs") as batch_op:
        batch_op.drop_constraint("fk_consumption_logs_profile_id", type_="foreignkey")
        batch_op.drop_index("ix_consumption_logs_profile_id")
        batch_op.drop_column("profile_id")

    with op.batch_alter_table("reviews") as batch_op:
        batch_op.drop_constraint("fk_reviews_profile_id", type_="foreignkey")
        batch_op.drop_index("ix_reviews_profile_id")
        batch_op.drop_column("profile_id")

    op.drop_table("profiles")
