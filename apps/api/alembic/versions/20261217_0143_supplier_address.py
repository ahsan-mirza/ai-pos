"""Add supplier street address for payables and directory forms.

Revision ID: 20261217_0143
Revises: 20261127_0142
Create Date: 2026-12-17
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261217_0143"
down_revision: str | None = "20261127_0142"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("suppliers", sa.Column("address", sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column("suppliers", "address")
