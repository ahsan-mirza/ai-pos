"""Customers added at the register: the `customer` sync event, offline-first like sales.

Registers create customers but never edit them. Credit terms and discounted price tiers are a manager's call: a
cashier without customers:manage gets the customer created on retail pricing with no credit, and a manager sets
the terms from the portal."""

from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import SyncRejected
from app.core.permissions import Permission
from app.models.customer import Customer, CustomerLedgerEntry
from app.models.user import User
from app.schemas.wholesale import CustomerWrite, RegisterCustomerPayload
from app.services import customer_service, ledger_service
from app.services.sync_service import SyncContext, register_handler
from app.services.sync_validation import parse_payload


def apply_customer(db: Session, settings: Settings, payload: dict[str, object], ctx: SyncContext) -> uuid.UUID:
    data = parse_payload(RegisterCustomerPayload, payload)
    if db.get(Customer, data.id) is not None:
        return data.id
    creator = db.get(User, data.created_by_id)
    if creator is None or Permission.POS_ACCESS.value not in creator.permissions:
        raise SyncRejected("The cashier adding the customer cannot use a register.")
    values = data.model_dump(exclude={"id", "created_by_id"})
    if Permission.CUSTOMERS_MANAGE.value not in creator.permissions:
        values.update(price_tier="RETAIL", credit_limit_cents=0, payment_terms="DUE_ON_RECEIPT")
    customer = customer_service.new_customer(db, CustomerWrite(**values), customer_id=data.id)
    db.flush()
    return customer.id


register_handler("customer", apply_customer)


class LedgerSettlementPayload(BaseModel):
    """Append-only balance settlement posted by a register. The id is the idempotency key."""

    model_config = ConfigDict(extra="ignore")

    id: uuid.UUID
    customer_id: uuid.UUID
    amount_cents: int = Field(ge=1, le=10_000_000_000)
    method: Literal["cash", "card", "transfer", "qr"]
    reference: str = ""
    note: str = ""
    invoice_ids: list[uuid.UUID] = Field(default_factory=list)
    cashier_id: uuid.UUID | None = None


def apply_customer_ledger(db: Session, settings: Settings, payload: dict[str, object], ctx: SyncContext) -> uuid.UUID:
    """Posts a payment without requiring the credit-limit module. A repeated id does not post twice."""
    del settings, ctx
    data = parse_payload(LedgerSettlementPayload, payload)
    customer = db.get(Customer, data.customer_id)
    if customer is None:
        raise SyncRejected("Customer does not exist.")
    marker = f"[{data.id}]"
    already = db.scalar(
        select(CustomerLedgerEntry.id).where(
            CustomerLedgerEntry.customer_id == customer.id,
            CustomerLedgerEntry.entry_type == "PAYMENT",
            CustomerLedgerEntry.note.startswith(marker),
        )
    )
    if already is not None:
        return already
    user_id = data.cashier_id if data.cashier_id is not None and db.get(User, data.cashier_id) is not None else None
    note = f"{marker} {data.note}".strip()
    entry, _allocations = ledger_service.receive_payment(
        db,
        customer,
        amount_cents=data.amount_cents,
        method=data.method,
        reference=data.reference.strip()[:120],
        note=note[:255],
        user_id=user_id,
        sale_ids=data.invoice_ids or None,
    )
    return entry.id


register_handler("customer_ledger", apply_customer_ledger)
