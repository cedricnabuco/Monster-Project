"""add photo_data column to consumption_logs

Revision ID: 0007_consumption_log_photo
Revises: 0006_badge_unlocks
Create Date: 2024-01-07 00:00:00.000000

Adds a nullable ``photo_data`` TEXT column to ``consumption_logs`` that stores
an optional base64 data URL of a photo attached to a diary entry. Null means no
photo was attached.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0007_consumption_log_photo"
down_revision: Union[str, None] = "0006_badge_unlocks"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "consumption_logs",
        sa.Column("photo_data", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("consumption_logs", "photo_data")
