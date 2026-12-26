"""Optimistic concurrency for dining areas and tables.

Revision ID: 20261226_0145
Revises: 20261217_0144
Create Date: 2026-12-26
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261226_0145"
down_revision: str | None = "20261217_0144"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("dining_areas", sa.Column("revision", sa.Integer(), nullable=False, server_default="1"))
    op.add_column("dining_tables", sa.Column("revision", sa.Integer(), nullable=False, server_default="1"))


def downgrade() -> None:
    op.drop_column("dining_tables", "revision")
    op.drop_column("dining_areas", "revision")
