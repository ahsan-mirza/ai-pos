"""Expand supplier and customer profile fields for Add/Edit forms.

Revision ID: 20261217_0144
Revises: 20261217_0143
Create Date: 2026-12-17
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261217_0144"
down_revision: str | None = "20261217_0143"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("suppliers", sa.Column("entity_type", sa.String(length=16), nullable=False, server_default="COMPANY"))
    op.add_column("suppliers", sa.Column("trading_name", sa.String(length=160), nullable=True))
    op.add_column("suppliers", sa.Column("contact_position", sa.String(length=120), nullable=True))
    op.add_column("suppliers", sa.Column("website", sa.String(length=255), nullable=True))
    op.add_column("suppliers", sa.Column("city", sa.String(length=120), nullable=True))
    op.add_column("suppliers", sa.Column("state", sa.String(length=120), nullable=True))
    op.add_column("suppliers", sa.Column("country", sa.String(length=120), nullable=True))
    op.add_column("suppliers", sa.Column("credit_limit_cents", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("suppliers", sa.Column("category", sa.String(length=80), nullable=True))
    op.add_column("suppliers", sa.Column("notes", sa.String(length=500), nullable=True))
    op.add_column("suppliers", sa.Column("vat_registered", sa.Boolean(), nullable=False, server_default=sa.false()))

    op.add_column("customers", sa.Column("city", sa.String(length=120), nullable=True))
    op.add_column("customers", sa.Column("state", sa.String(length=120), nullable=True))
    op.add_column("customers", sa.Column("country", sa.String(length=120), nullable=True))


def downgrade() -> None:
    op.drop_column("customers", "country")
    op.drop_column("customers", "state")
    op.drop_column("customers", "city")
    op.drop_column("suppliers", "vat_registered")
    op.drop_column("suppliers", "notes")
    op.drop_column("suppliers", "category")
    op.drop_column("suppliers", "credit_limit_cents")
    op.drop_column("suppliers", "country")
    op.drop_column("suppliers", "state")
    op.drop_column("suppliers", "city")
    op.drop_column("suppliers", "website")
    op.drop_column("suppliers", "contact_position")
    op.drop_column("suppliers", "trading_name")
    op.drop_column("suppliers", "entity_type")
