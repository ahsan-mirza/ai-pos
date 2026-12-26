from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.payloads import ApiModel, ComboChoice, ModifierChoice

ServiceType = Literal["DINE_IN", "TAKEAWAY", "DELIVERY"]
OrderStatus = Literal["OPEN", "SETTLED", "VOID", "REVIEW"]
TableStatus = Literal["free", "seated", "ordered", "bill"]
KitchenPhase = Literal["none", "queued", "preparing", "partial", "ready", "served"]
PaymentPhase = Literal["none", "unpaid", "partial", "pending", "paid"]
OrderPhase = Literal["none", "draft", "submitted", "in_progress"]


class OrderItemIn(ApiModel):
    # Registers mint line ids so retries and offline copies never duplicate a line.
    id: UUID
    product_id: UUID
    quantity: int = Field(ge=1, le=1000)
    unit_price_cents: int = Field(ge=0)
    modifiers: list[ModifierChoice] = Field(default_factory=list, max_length=30)
    price_option_id: UUID | None = None
    # Absent follows the menu item. An explicit value that disagrees with that item is refused.
    # Other business types still treat absent as "keep the recipe".
    skip_recipe: bool | None = None
    # Meal components for a combo item; each fires to its own kitchen station.
    components: list[ComboChoice] = Field(default_factory=list, max_length=20)
    seat: int | None = Field(default=None, ge=1, le=99)
    note: str | None = Field(default=None, max_length=160)


class OrderCreate(ApiModel):
    id: UUID
    store_id: UUID
    service_type: ServiceType = "DINE_IN"
    table_id: UUID | None = None
    covers: int = Field(default=0, ge=0, le=200)
    name: str | None = Field(default=None, max_length=80)
    note: str | None = Field(default=None, max_length=255)
    customer_id: UUID | None = None
    delivery_phone: str | None = Field(default=None, max_length=40)
    delivery_address: str | None = Field(default=None, max_length=255)
    # The cashier working the order; registers authenticate as the device.
    user_id: UUID | None = None
    # Set only when this register already showed a tag. The server keeps that tag; it does not mint a second one.
    display_tag: str | None = Field(default=None, max_length=24)
    items: list[OrderItemIn] = Field(default_factory=list, max_length=200)


class OrderTagIssue(ApiModel):
    id: UUID
    store_id: UUID
    service_type: Literal["TAKEAWAY", "DELIVERY"]
    display_tag: str | None = Field(default=None, max_length=24)


class OrderTagOut(ApiModel):
    id: UUID
    store_id: UUID
    service_type: Literal["TAKEAWAY", "DELIVERY"]
    tag: str


class OrderUpdate(ApiModel):
    revision: int
    user_id: UUID | None = None
    covers: int | None = Field(default=None, ge=0, le=200)
    name: str | None = Field(default=None, max_length=80)
    note: str | None = Field(default=None, max_length=255)
    customer_id: UUID | None = None
    delivery_phone: str | None = Field(default=None, max_length=40)
    delivery_address: str | None = Field(default=None, max_length=255)
    service_type: ServiceType | None = None
    # Set when seating an order that is moving to dine-in. Other type changes release the table.
    table_id: UUID | None = None
    reason: str | None = Field(default=None, max_length=160)


class OrderItemsAdd(ApiModel):
    revision: int
    user_id: UUID | None = None
    items: list[OrderItemIn] = Field(min_length=1, max_length=100)


class OrderAction(ApiModel):
    revision: int
    user_id: UUID | None = None


class ItemQuantity(ApiModel):
    revision: int
    user_id: UUID | None = None
    quantity: int = Field(ge=1, le=1000)
    # The same id on a retry returns the order that the first request already saved.
    event_id: UUID | None = None


class ItemDecrease(ApiModel):
    revision: int
    user_id: UUID | None = None
    reason: str = Field(min_length=3, max_length=160)
    event_id: UUID | None = None


class ItemVoid(ApiModel):
    revision: int
    user_id: UUID | None = None
    reason: str = Field(min_length=3, max_length=160)
    # Required only when the kitchen has already served the item, or when the whole order is cancelled
    # after it was sent. An open table line that is still unserved uses the cashier's pos:orders grant.
    approved_by_id: UUID | None = None
    event_id: UUID | None = None


class OrderMove(ApiModel):
    revision: int
    user_id: UUID | None = None
    table_id: UUID | None


class DeliveryAssign(ApiModel):
    revision: int
    user_id: UUID | None = None
    rider_id: UUID
    phone: str | None = Field(default=None, max_length=40)
    address: str | None = Field(default=None, max_length=255)


class DeliveryProgress(ApiModel):
    revision: int
    user_id: UUID | None = None
    collected_cents: int | None = Field(default=None, ge=0)


class CodCollection(ApiModel):
    revision: int
    user_id: UUID | None = None
    collected_cents: int = Field(ge=0)


class CodHandoverIn(ApiModel):
    revision: int
    user_id: UUID | None = None
    shift_id: UUID
    received_cents: int = Field(ge=1)
    idempotency_key: str = Field(min_length=8, max_length=80)
    note: str = Field(default="", max_length=255)
    # Required when received_cents is less than the amount the order still owes.
    approved_by_id: UUID | None = None


class DeliveryOutcome(ApiModel):
    revision: int
    user_id: UUID | None = None
    status: Literal["FAILED", "RETURNED"]
    reason: str = Field(min_length=3, max_length=160)


class OrderMerge(ApiModel):
    revision: int
    user_id: UUID | None = None
    # The order this one is folded into; this order is voided once its lines move.
    into_order_id: UUID
    into_revision: int


class OrderItemOut(ApiModel):
    id: UUID
    product_id: UUID
    product_name: str
    quantity: int
    unit_price_cents: int
    modifiers: list[dict] = Field(default_factory=list)
    price_option_id: UUID | None = None
    price_option_name: str | None = None
    price_option_cents: int | None = None
    skip_recipe: bool = False
    components: list[dict] = Field(default_factory=list)
    seat: int | None
    note: str | None
    sent_at: datetime | None
    voided_at: datetime | None
    void_reason: str | None
    paid_sale_id: UUID | None
    # The original sent line this extra belongs to. Empty on the first send and on unsent lines.
    source_item_id: UUID | None = None
    # Kitchen progress once the KDS module is on: "new", "preparing", "ready", "bumped".
    kitchen_status: str | None = None


class OrderOut(ApiModel):
    id: UUID
    store_id: UUID
    number: int
    service_type: ServiceType
    display_tag: str | None = None
    status: OrderStatus
    table_id: UUID | None
    table_label: str | None
    covers: int
    name: str | None
    note: str | None
    customer_id: UUID | None
    opened_by_id: UUID
    opened_by_name: str | None
    revision: int
    bill_requested_at: datetime | None
    opened_at: datetime
    closed_at: datetime | None
    updated_at: datetime
    channel_id: UUID | None = None
    channel_name: str | None = None
    external_ref: str | None = None
    channel_status: str | None = None
    prep_minutes: int | None = None
    payment_arrangement: Literal["PAID_NOW", "CREDIT", "COD"] | None = None
    delivery_status: Literal[
        "PENDING", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED", "RETURNED", "CANCELLED"
    ] | None = None
    rider_id: UUID | None = None
    rider_name: str | None = None
    delivery_phone: str | None = None
    delivery_address: str | None = None
    cod_expected_cents: int = 0
    cod_collected_cents: int = 0
    cod_handed_cents: int = 0
    payment_state: str | None = None
    items: list[OrderItemOut]
    # Unpaid, unvoided lines at their ordered prices (before tax and service charge).
    open_cents: int


class OrderSyncItem(OrderItemIn):
    sent_at: datetime | None = None
    voided_at: datetime | None = None
    void_reason: str | None = Field(default=None, max_length=160)


class OrderSyncPayload(ApiModel):
    """An order a register opened or added to while offline. New lines merge by id. A line that arrives
    already voided records that cancellation; nothing else on an existing line is overwritten."""

    id: UUID
    store_id: UUID
    service_type: ServiceType = "DINE_IN"
    table_id: UUID | None = None
    covers: int = Field(default=0, ge=0, le=200)
    name: str | None = Field(default=None, max_length=80)
    note: str | None = Field(default=None, max_length=255)
    delivery_phone: str | None = Field(default=None, max_length=40)
    delivery_address: str | None = Field(default=None, max_length=255)
    opened_by_id: UUID
    opened_at: datetime
    display_tag: str | None = Field(default=None, max_length=24)
    items: list[OrderSyncItem] = Field(default_factory=list, max_length=200)


class TableConflictDecision(ApiModel):
    user_id: UUID
    decision: Literal["separate", "reassign", "void"]
    table_id: UUID | None = None


class DiningAreaIn(ApiModel):
    # A register mints the id so an area created offline keeps the same id after sync.
    id: UUID | None = None
    store_id: UUID
    name: str = Field(min_length=1, max_length=60)
    position: int = Field(default=0, ge=0, le=1000)
    is_active: bool = True
    # Required on update. A create leaves it empty and the server starts at 1.
    revision: int | None = Field(default=None, ge=1)


class DiningTableIn(ApiModel):
    # A register mints the id so a table created offline keeps the same id after sync.
    id: UUID | None = None
    area_id: UUID
    label: str = Field(min_length=1, max_length=16)
    seats: int = Field(default=4, ge=1, le=50)
    shape: Literal["square", "round", "rect"] = "square"
    x: int = Field(default=0, ge=0, le=200)
    y: int = Field(default=0, ge=0, le=200)
    w: int = Field(default=2, ge=1, le=20)
    h: int = Field(default=2, ge=1, le=20)
    is_active: bool = True
    # Required on update. A create leaves it empty and the server starts at 1.
    revision: int | None = Field(default=None, ge=1)


class DiningTableOut(DiningTableIn):
    id: UUID
    revision: int = 1
    # Live state from the open orders seated at it.
    status: TableStatus = "free"
    order_id: UUID | None = None
    order_number: int | None = None
    covers: int = 0
    seated_at: datetime | None = None
    open_cents: int = 0
    # Read from the open tab. Not stored on the table, and not inferred from occupancy.
    guest_name: str | None = None
    kitchen: KitchenPhase = "none"
    payment: PaymentPhase = "none"
    order_progress: OrderPhase = "none"
    kitchen_ready: int = 0
    kitchen_sent: int = 0


class DiningAreaOut(DiningAreaIn):
    id: UUID
    revision: int = 1
    tables: list[DiningTableOut]


class FloorOut(ApiModel):
    store_id: UUID
    areas: list[DiningAreaOut]


SuggestionKind = Literal["usual", "new", "pair"]


class GuestSuggestionOut(ApiModel):
    product_id: UUID
    name: str
    price_cents: int
    currency: str
    kind: SuggestionKind
    pitch: str
    modifiers: list[ModifierChoice] = Field(default_factory=list)


class GuestSuggestionsOut(ApiModel):
    suggestions: list[GuestSuggestionOut]
