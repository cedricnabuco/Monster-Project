"""add photo_url to consumption_logs

Revision ID: 0002_consumption_log_photo
Revises: 0001_initial
Create Date: 2026-10-04 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0002_consumption_log_photo"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("consumption_logs") as batch_op:
        batch_op.add_column(sa.Column("photo_url", sa.String(length=500), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("consumption_logs") as batch_op:
        batch_op.drop_column("photo_url")
