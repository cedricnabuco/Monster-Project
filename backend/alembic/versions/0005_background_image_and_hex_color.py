"""add background_image to monsters and normalize color to hex (#RRGGBB)

Revision ID: 0005_background_image_and_hex_color
Revises: 0004_volume_ml
Create Date: 2024-01-05 00:00:00.000000

Resolves the DevPlan.md "color ambíguo" backlog item: the seed stored
Portuguese color names (e.g. "Preto/Prata") that are not valid CSS colors.
After this migration every ``monsters.color`` is a full ``#RRGGBB`` hex string
(or null) and each row may carry a curated ``background_image`` path.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0005_background_image_and_hex_color"
down_revision: Union[str, None] = "0004_volume_ml"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# Legacy Portuguese color name -> normalized #RRGGBB hex. One UPDATE per legacy
# value runs; rows already holding a hex value match no WHERE clause and are
# left untouched. Juice Mango Loco ("Amarelo/Laranja") is handled separately so
# it ends exactly at #FF6A00 (its curated card color).
LEGACY_COLOR_TO_HEX: dict[str, str] = {
    "Verde": "#39FF14",
    "Preto/Prata": "#9CA3AF",
    "Preto": "#1F2937",
    "Branco": "#E5E7EB",
    "Rosa/Vermelho": "#FB4B6A",
    "Roxo": "#8B5CF6",
    "Laranja": "#FF8A1E",
    "Pêssego": "#FFB07C",
    "Rosa": "#FF6FA3",
    "Azul/Vermelho": "#2563EB",
    "Amarelo-dourado": "#E7C100",
    "Âmbar": "#D99A2B",
}


def upgrade() -> None:
    # (a) Add the nullable background_image column. batch_alter_table keeps the
    # ADD COLUMN safe on SQLite (which otherwise can't ALTER in place).
    with op.batch_alter_table("monsters") as batch:
        batch.add_column(
            sa.Column("background_image", sa.String(length=500), nullable=True)
        )

    # (b) Normalize legacy Portuguese color names to hex (one UPDATE each).
    # Already-hex rows match nothing here and stay as-is.
    for legacy, hex_value in LEGACY_COLOR_TO_HEX.items():
        op.execute(
            sa.text("UPDATE monsters SET color = :hex WHERE color = :legacy").bindparams(
                hex=hex_value, legacy=legacy
            )
        )

    # (c) Juice Mango Loco: its legacy color is "Amarelo/Laranja" (NOT caught
    # by the "Laranja" update above). Pin it to #FF6A00 and attach the curated
    # background so its podium card looks exactly like before.
    op.execute(
        sa.text(
            "UPDATE monsters SET color = :color, background_image = :bg "
            "WHERE name = :name"
        ).bindparams(
            color="#FF6A00",
            bg="/images/monsters/mango-loco/bg.jpg",
            name="Juice Mango Loco",
        )
    )


def downgrade() -> None:
    # Only the background_image column drop is a faithful reversal.
    with op.batch_alter_table("monsters") as batch:
        batch.drop_column("background_image")
    # The color PT->hex normalization is intentionally NOT reversed: the map is
    # lossy (three "Laranja" cans collapse to #FF8A1E, so the original names
    # cannot be recovered), mirroring how 0002 documents its lossy transform.
    # Hex values are left in place on downgrade.
