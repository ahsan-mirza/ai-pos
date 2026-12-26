"""Let takeaway tags follow the same tenant policy as open orders.

Revision ID: 20261226_0146
Revises: 20261226_0145
Create Date: 2026-12-26

order_tags required app.store_id. A register request that had a tenant and no
branch then failed the insert, and sync turned that into HTTP 500. Tenant
isolation stays in force. The service still writes the order's store_id.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261226_0146"
down_revision: str | None = "20261226_0145"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ("order_tags", "order_tag_counters")

TENANT = """
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
"""

STORE = """
    USING (
      tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
      AND store_id = NULLIF(current_setting('app.store_id', true), '')::uuid
    )
    WITH CHECK (
      tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
      AND store_id = NULLIF(current_setting('app.store_id', true), '')::uuid
    )
"""


def upgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(sa.text(f'DROP POLICY IF EXISTS tenant_isolation ON "{table}"'))
        op.execute(sa.text(f'CREATE POLICY tenant_isolation ON "{table}" {TENANT}'))


def downgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(sa.text(f'DROP POLICY IF EXISTS tenant_isolation ON "{table}"'))
        op.execute(sa.text(f'CREATE POLICY tenant_isolation ON "{table}" {STORE}'))
