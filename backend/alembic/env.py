"""Alembic migration environment wired to the application models/settings."""
from __future__ import annotations

from logging.config import fileConfig

from alembic import context
from alembic.ddl.impl import DefaultImpl
from sqlalchemy import Column, MetaData, PrimaryKeyConstraint, String, Table
from sqlalchemy import engine_from_config, pool

from app.config import settings
from app.database import Base

# Import models so their tables register on Base.metadata.
from app import models  # noqa: F401

# ── Widen the alembic_version.version_num column (bootstrap-time fix) ──
#
# Alembic's default version table hardcodes ``version_num VARCHAR(32)``.
# Our descriptive revision ids (e.g. ``0005_background_image_and_hex_color``,
# 35 chars) overflow that on Postgres, which enforces varchar length and
# fails ``alembic upgrade head`` with StringDataRightTruncation when it
# records the revision. SQLite's loose typing hides the problem locally.
#
# We override the documented ``version_table_impl`` hook (Alembic >= 1.14)
# so a *fresh* database bootstraps the version table with VARCHAR(255),
# leaving room for every current and future revision id. Overriding on
# ``DefaultImpl`` applies to every dialect; the resulting column matches the
# varchar(255) the maintainer already applied by hand to the live Neon DB,
# so an already-stamped database needs no change. This touches only the
# alembic bookkeeping table, never the application schema.
_VERSION_NUM_LENGTH = 255


def _version_table_impl(
    self,
    *,
    version_table: str,
    version_table_schema,
    version_table_pk: bool,
    **kw,
) -> Table:
    vt = Table(
        version_table,
        MetaData(),
        Column("version_num", String(_VERSION_NUM_LENGTH), nullable=False),
        schema=version_table_schema,
    )
    if version_table_pk:
        vt.append_constraint(
            PrimaryKeyConstraint("version_num", name=f"{version_table}_pkc")
        )
    return vt


DefaultImpl.version_table_impl = _version_table_impl

config = context.config

# Inject the application's DATABASE_URL (overriding alembic.ini).
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _is_sqlite() -> bool:
    return settings.DATABASE_URL.startswith("sqlite")


def run_migrations_offline() -> None:
    context.configure(
        url=settings.DATABASE_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=_is_sqlite(),
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=_is_sqlite(),
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
