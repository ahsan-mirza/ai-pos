import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import select

from app.core import capabilities as catalog
from app.models.inventory import InventoryLevel
from app.models.sale import Sale
from app.models.sale_item import SaleItem
from app.models.sales_order import DeliveryNote, SalesOrder
from app.models.store import Store
from app.models.user import User
from app.services import sales_order_service
from wholesale_support import CABLE, CASHIER_ID, PHONE, STORE, admin, create_customer, device, line, seed

SIGNATURE = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)


def enable_orders(client) -> None:
    headers, _ = admin(client)
    chosen = [capability.value for capability in catalog.ELECTRONICS_WHOLESALE] + ["sales_orders"]
    response = client.put(
        "/api/v1/settings/profile",
        headers=headers,
        json={"business_profile": "electronics_wholesale", "capabilities": chosen},
    )
    assert response.status_code == 200, response.text


@pytest.fixture(autouse=True)
def orders_on(client) -> None:
    enable_orders(client)


def product(client, product_id: str) -> dict:
    return client.get(f"/api/v1/products/{product_id}", headers=device()).json()


def create(client, headers, customer_id: str, lines: list[dict], **extra):
    body = {"store_id": STORE, "customer_id": customer_id, "lines": lines, **extra}
    return client.post("/api/v1/sales-orders", headers=headers, json=body)


def test_partial_delivery_backorder_and_allocation(client, session) -> None:
    seed(client)
    headers, _ = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    created = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 600}], confirm=True)
    assert created.status_code == 201, created.text
    order = created.json()
    assert order["number"] == "DT-01-SO-000001"
    assert order["status"] == "CONFIRMED"
    assert order["total_cents"] == 600 * 1500
    order_line = order["lines"][0]
    assert order_line["quantity_reserved"] == 500 and order_line["backordered"] == 100
    assert product(client, CABLE)["quantity_reserved"] == 500

    waiting = client.get("/api/v1/sales-orders/backorders", headers=headers).json()
    assert [(row["order_number"], row["backordered"]) for row in waiting] == [(order["number"], 100)]

    picked = client.post(f"/api/v1/sales-orders/{order['id']}/pick", headers=headers)
    assert picked.status_code == 200, picked.text
    assert picked.json()["status"] == "PICKING"
    pick = picked.json()["pick_lists"][0]
    assert pick["lines"][0]["quantity"] == 500
    pdf = client.get(f"/api/v1/sales-orders/pick-lists/{pick['id']}/pdf", headers=headers)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")

    first = client.post(
        f"/api/v1/sales-orders/{order['id']}/dispatch",
        headers=headers,
        json={"lines": [{"order_line_id": order_line["id"], "quantity": 300}], "vehicle": "VAN-1"},
    )
    assert first.status_code == 200, first.text
    state = first.json()
    assert state["status"] == "PARTIALLY_DELIVERED"
    assert state["lines"][0]["quantity_delivered"] == 300
    assert state["lines"][0]["quantity_reserved"] == 200
    note = state["deliveries"][0]
    assert note["number"] == "DT-01-DN-000001"
    assert note["invoice_total_cents"] == 300 * 1500
    stock = product(client, CABLE)
    assert stock["stock_quantity"] == 200 and stock["quantity_reserved"] == 200

    invoice = session.get(Sale, uuid.UUID(note["sale_id"]))
    assert invoice.sales_order_id == uuid.UUID(order["id"])
    assert invoice.payment_method == "on_account"
    items = session.scalars(select(SaleItem).where(SaleItem.sale_id == invoice.id)).all()
    assert {item.sales_order_line_id for item in items} == {uuid.UUID(order_line["id"])}

    level = session.scalar(
        select(InventoryLevel).where(
            InventoryLevel.product_id == uuid.UUID(CABLE), InventoryLevel.store_id == uuid.UUID(STORE)
        )
    )
    level.quantity_on_hand += 150
    session.commit()
    allocated = client.post(f"/api/v1/sales-orders/{order['id']}/allocate", headers=headers).json()
    assert allocated["lines"][0]["quantity_reserved"] == 300 and allocated["lines"][0]["backordered"] == 0

    rest = client.post(
        f"/api/v1/sales-orders/{order['id']}/dispatch",
        headers=headers,
        json={"lines": [{"order_line_id": order_line["id"], "quantity": 300}]},
    )
    assert rest.status_code == 200, rest.text
    assert rest.json()["status"] == "DELIVERED"
    assert rest.json()["delivered_cents"] == order["total_cents"]
    assert product(client, CABLE)["quantity_reserved"] == 0
    invoices = session.scalars(select(Sale).where(Sale.sales_order_id == uuid.UUID(order["id"]))).all()
    assert sorted(sale.total_cents for sale in invoices) == [300 * 1500, 300 * 1500]

    over = client.post(
        f"/api/v1/sales-orders/{order['id']}/dispatch",
        headers=headers,
        json={"lines": [{"order_line_id": order_line["id"], "quantity": 1}]},
    )
    assert over.status_code == 409


def test_credit_limit_blocks_confirmation_without_approval(client) -> None:
    seed(client)
    headers, admin_id = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=50_000)
    order = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 40}]).json()
    assert order["status"] == "DRAFT"
    assert product(client, CABLE)["quantity_reserved"] == 0

    blocked = client.post(f"/api/v1/sales-orders/{order['id']}/confirm", headers=headers, json={})
    assert blocked.status_code == 422
    assert blocked.json()["error"]["code"] == "credit_limit"

    approved = client.post(
        f"/api/v1/sales-orders/{order['id']}/confirm", headers=headers, json={"credit_approved_by_id": admin_id}
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "CONFIRMED"
    assert product(client, CABLE)["quantity_reserved"] == 40


def test_serialized_dispatch_assigns_imeis_and_records_pod(client, session) -> None:
    values = seed(client, phone_units=3)
    headers, _ = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    order = create(client, headers, customer["id"], [{"product_id": PHONE, "quantity": 2}], confirm=True).json()
    order_line = order["lines"][0]
    assert order_line["is_serialized"] and order_line["quantity_reserved"] == 2

    shipped = client.post(
        f"/api/v1/sales-orders/{order['id']}/dispatch",
        headers=headers,
        json={"lines": [{"order_line_id": order_line["id"], "quantity": 2}]},
    )
    assert shipped.status_code == 200, shipped.text
    note = shipped.json()["deliveries"][0]
    assert len(note["lines"][0]["serial_suffixes"]) == 2
    sale_out = client.get(f"/api/v1/sales/{note['sale_id']}", headers=device()).json()
    sold = [item["serial_value"] for item in sale_out["items"]]
    assert len(sold) == 2 and set(sold) <= set(values)

    signed = client.post(
        f"/api/v1/sales-orders/deliveries/{note['id']}/deliver",
        headers=headers,
        json={"receiver_name": "Omar at reception", "signature": SIGNATURE},
    )
    assert signed.status_code == 200, signed.text
    assert signed.json()["status"] == "DELIVERED" and signed.json()["has_signature"]
    again = client.post(
        f"/api/v1/sales-orders/deliveries/{note['id']}/deliver", headers=headers, json={"receiver_name": "Omar"}
    )
    assert again.status_code == 409

    for path in (f"/api/v1/sales-orders/deliveries/{note['id']}/pdf", f"/api/v1/sales-orders/{order['id']}/pdf"):
        pdf = client.get(path, headers=headers)
        assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_quote_becomes_order_and_moves_the_hold(client) -> None:
    seed(client)
    headers, _ = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    quote_id = str(uuid.uuid4())
    items = [line(CABLE, 30, 1500)]
    quote = client.post(
        "/api/v1/quotes",
        headers=device(),
        json={
            "id": quote_id,
            "store_id": STORE,
            "cashier_id": CASHIER_ID,
            "currency": "USD",
            "sale_type": "WHOLESALE",
            "customer_id": customer["id"],
            "valid_days": 7,
            "subtotal_cents": 45_000,
            "tax_cents": 0,
            "total_cents": 45_000,
            "items": items,
        },
    )
    assert quote.status_code == 201, quote.text
    assert product(client, CABLE)["quantity_reserved"] == 30

    converted = client.post(f"/api/v1/sales-orders/from-quote/{quote_id}", headers=headers)
    assert converted.status_code == 201, converted.text
    order = converted.json()
    assert order["status"] == "CONFIRMED" and order["source"] == "quote"
    assert order["lines"][0]["quantity_ordered"] == 30 and order["lines"][0]["quantity_reserved"] == 30
    assert product(client, CABLE)["quantity_reserved"] == 30
    assert client.get(f"/api/v1/quotes/{quote_id}", headers=headers).json()["quote_status"] == "CONVERTED"
    assert client.post(f"/api/v1/sales-orders/from-quote/{quote_id}", headers=headers).status_code == 422
    timeline = client.get(f"/api/v1/sales-orders/{order['id']}/events", headers=headers)
    body = timeline.json()
    assert [row["kind"] for row in body] == ["created", "confirmed"]
    assert body[1]["summary"] and body[1]["created_at"] and body[1]["actor_name"]


def test_cancel_releases_stock_and_agreed_prices_need_approval(client) -> None:
    seed(client)
    headers, admin_id = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    cheaper = [{"product_id": CABLE, "quantity": 10, "unit_price_cents": 1100}]
    assert create(client, headers, customer["id"], cheaper).status_code == 403
    order = create(client, headers, customer["id"], cheaper, confirm=True, price_approved_by_id=admin_id).json()
    assert order["lines"][0]["unit_price_cents"] == 1100 and order["lines"][0]["list_price_cents"] == 1500
    assert product(client, CABLE)["quantity_reserved"] == 10

    trimmed = client.post(
        f"/api/v1/sales-orders/{order['id']}/cancel-lines",
        headers=headers,
        json={"lines": [{"order_line_id": order["lines"][0]["id"], "quantity": 4}], "reason": "Customer cut back"},
    )
    assert trimmed.status_code == 200, trimmed.text
    assert trimmed.json()["lines"][0]["outstanding"] == 6
    assert product(client, CABLE)["quantity_reserved"] == 6

    cancelled = client.post(
        f"/api/v1/sales-orders/{order['id']}/cancel", headers=headers, json={"reason": "Order withdrawn"}
    )
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "CANCELLED"
    assert product(client, CABLE)["quantity_reserved"] == 0
    kinds = [
        row["kind"]
        for row in client.get(f"/api/v1/sales-orders/{order['id']}/events", headers=headers).json()
    ]
    assert kinds == ["created", "confirmed", "lines_cancelled", "cancelled"]
    again = client.post(
        f"/api/v1/sales-orders/{order['id']}/cancel", headers=headers, json={"reason": "Order withdrawn"}
    )
    assert again.status_code == 409
    assert [
        row["kind"]
        for row in client.get(f"/api/v1/sales-orders/{order['id']}/events", headers=headers).json()
    ] == kinds
    listing = client.get("/api/v1/sales-orders", headers=headers, params={"status": "CANCELLED"})
    assert listing.headers["X-Total-Count"] == "1"

    today = date.today()
    report = client.get(
        "/api/v1/reports/cancellations",
        headers=headers,
        params={"from": (today - timedelta(days=1)).isoformat(), "to": (today + timedelta(days=1)).isoformat()},
    )
    assert report.status_code == 200, report.text
    body = report.json()
    cancelled = [row for row in body["rows"] if row["status"] == "cancelled"]
    assert len(cancelled) == 1
    assert cancelled[0]["reason_code"] == "other"
    assert cancelled[0]["cancelled_value_cents"] == 10 * 1100
    assert body["fully_cancelled"] >= 1


def test_a_customer_reason_is_kept_apart_from_a_partial_cancel(client) -> None:
    seed(client)
    headers, _admin = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    first = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 4}], confirm=True).json()
    second = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 6}], confirm=True).json()
    partial = client.post(
        f"/api/v1/sales-orders/{first['id']}/cancel-lines",
        headers=headers,
        json={
            "lines": [{"order_line_id": first["lines"][0]["id"], "quantity": 1}],
            "reason": "[changed_mind] One fewer cable",
        },
    )
    assert partial.status_code == 200, partial.text
    full = client.post(
        f"/api/v1/sales-orders/{second['id']}/cancel",
        headers=headers,
        json={"reason": "[entry_mistake] Wrong customer"},
    )
    assert full.status_code == 200, full.text
    today = date.today()
    report = client.get(
        "/api/v1/reports/cancellations",
        headers=headers,
        params={"from": (today - timedelta(days=1)).isoformat(), "to": (today + timedelta(days=1)).isoformat()},
    )
    assert report.status_code == 200, report.text
    body = report.json()
    assert body["created_orders"] == 2
    assert body["fully_cancelled"] == 1
    assert body["partially_cancelled"] == 1
    assert body["full_cancellation_rate"] == 50.0
    assert body["partial_cancellation_rate"] == 50.0
    assert body["customer_requested"] == 1
    assert body["employee_initiated"] == 1
    by_code = {row["reason_code"]: row for row in body["rows"]}
    assert by_code["changed_mind"]["full"] is False
    assert by_code["changed_mind"]["cancelled_value_cents"] == 1500
    assert by_code["entry_mistake"]["cancelled_value_cents"] == 6 * 1500


def test_register_pin_can_read_cancellations_report(client) -> None:
    """Void & waste on the till uses a pos-scoped unlock token, not a portal session."""
    seed(client)
    pin = client.post(
        "/api/v1/auth/login-pin",
        json={"username": "admin", "pin": "2468"},
        headers={"X-Api-Key": "test-api-key-value"},
    )
    assert pin.status_code == 200, pin.text
    assert pin.json()["scope"] == "pos"
    today = date.today()
    report = client.get(
        "/api/v1/reports/cancellations",
        headers={"Authorization": f"Bearer {pin.json()['access_token']}"},
        params={"from": (today - timedelta(days=1)).isoformat(), "to": (today + timedelta(days=1)).isoformat()},
    )
    assert report.status_code == 200, report.text
    assert "rows" in report.json()


def test_register_saves_an_order_for_its_cashier(client) -> None:
    seed(client)
    headers, admin_id = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    saved = create(
        client,
        device(),
        customer["id"],
        [{"product_id": CABLE, "quantity": 5}],
        user_id=admin_id,
        source="register",
        confirm=True,
    )
    assert saved.status_code == 201, saved.text
    assert saved.json()["source"] == "register"
    nobody = create(client, device(), customer["id"], [{"product_id": CABLE, "quantity": 5}])
    assert nobody.status_code == 422


def test_module_off_hides_orders(client) -> None:
    headers, _ = admin(client)
    chosen = [capability.value for capability in catalog.ELECTRONICS_WHOLESALE]
    client.put(
        "/api/v1/settings/profile",
        headers=headers,
        json={"business_profile": "electronics_wholesale", "capabilities": chosen},
    )
    assert client.get("/api/v1/sales-orders", headers=headers).status_code == 403


def test_repeated_external_order_is_stored_once(client) -> None:
    seed(client)
    headers, _user = admin(client)
    customer = create_customer(client, headers)
    lines = [{"product_id": CABLE, "quantity": 1}]
    extra = {"source": "ecommerce", "channel_ref": "SHOP-100"}
    first = create(client, headers, customer["id"], lines, **extra)
    second = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 4}], **extra)
    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text
    assert first.json()["id"] == second.json()["id"]
    assert first.json()["lines"][0]["quantity_ordered"] == 1
    board = client.get("/api/v1/sales-orders/board", headers=headers)
    assert board.status_code == 200, board.text
    body = board.json()
    assert body["orders_today"] == 1
    assert body["orders_open"] == 0
    assert body["out_for_delivery"] == 0
    assert body["map_configured"] is False
    timeline = client.get(f"/api/v1/sales-orders/{first.json()['id']}/events", headers=headers)
    assert timeline.status_code == 200, timeline.text
    assert [row["kind"] for row in timeline.json()] == ["created"]


def test_blank_channel_refs_stay_separate_and_a_mismatch_is_rejected(client) -> None:
    seed(client)
    headers, _user = admin(client)
    first_customer = create_customer(client, headers)
    second_customer = create_customer(
        client,
        headers,
        name="Other account",
        company_name="Other account LLC",
        trn_vat_number="100200300400004",
    )
    one = create(client, headers, first_customer["id"], [{"product_id": CABLE, "quantity": 1}])
    two = create(client, headers, first_customer["id"], [{"product_id": CABLE, "quantity": 1}])
    assert one.status_code == 201 and two.status_code == 201
    assert one.json()["id"] != two.json()["id"]
    kept = create(
        client,
        headers,
        first_customer["id"],
        [{"product_id": CABLE, "quantity": 2}],
        source="ecommerce",
        channel_ref="  SHOP-200  ",
    )
    retry = create(
        client,
        headers,
        first_customer["id"],
        [{"product_id": CABLE, "quantity": 9}],
        source="ecommerce",
        channel_ref="SHOP-200",
    )
    assert kept.json()["id"] == retry.json()["id"]
    assert kept.json()["lines"][0]["quantity_ordered"] == 2
    other_channel = create(
        client,
        headers,
        first_customer["id"],
        [{"product_id": CABLE, "quantity": 1}],
        source="b2b",
        channel_ref="SHOP-200",
    )
    assert other_channel.status_code == 201
    assert other_channel.json()["id"] != kept.json()["id"]
    clash = create(
        client,
        headers,
        second_customer["id"],
        [{"product_id": CABLE, "quantity": 1}],
        source="ecommerce",
        channel_ref="SHOP-200",
    )
    assert clash.status_code == 409
    assert clash.json()["error"]["code"] == "channel_order_exists"


def test_lost_lookup_still_returns_the_original_order(client, monkeypatch) -> None:
    seed(client)
    headers, _user = admin(client)
    customer = create_customer(client, headers)
    extra = {"source": "ecommerce", "channel_ref": "SHOP-RACE"}
    first = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 3}], **extra)
    assert first.status_code == 201, first.text
    real = sales_order_service._channel_order
    seen = {"n": 0}

    def miss_the_second_lookup(db, source, channel_ref):
        seen["n"] += 1
        if seen["n"] == 1:
            return None
        return real(db, source, channel_ref)

    monkeypatch.setattr(sales_order_service, "_channel_order", miss_the_second_lookup)
    second = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 8}], **extra)
    assert second.status_code == 201, second.text
    assert second.json()["id"] == first.json()["id"]
    assert second.json()["lines"][0]["quantity_ordered"] == 3
    listed = client.get("/api/v1/sales-orders", headers=headers)
    assert listed.status_code == 200
    assert listed.headers["X-Total-Count"] == "1"


def test_board_counts_ignore_yesterday_and_another_branch(client, session) -> None:
    seed(client)
    headers, _user = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    old = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 1}], confirm=True)
    fresh = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 1}], confirm=True)
    assert old.status_code == 201 and fresh.status_code == 201
    stored = session.get(SalesOrder, uuid.UUID(old.json()["id"]))
    stored.created_at = datetime.now(UTC) - timedelta(days=2)
    session.commit()
    board = client.get("/api/v1/sales-orders/board", headers=headers)
    assert board.status_code == 200, board.text
    body = board.json()
    assert body["orders_today"] == 1
    assert body["orders_open"] == 2
    assert {row["id"] for row in body["rows"]} == {old.json()["id"], fresh.json()["id"]}

    other = Store(code="DT-02", name="Other branch", currency="USD")
    session.add(other)
    session.commit()
    user = session.scalar(select(User).where(User.username == "admin"))
    user.store_id = other.id
    session.commit()
    pinned, _user = admin(client)
    denied = client.get("/api/v1/sales-orders/board", headers=pinned, params={"store_id": STORE})
    assert denied.status_code == 404
    own = client.get("/api/v1/sales-orders/board", headers=pinned)
    assert own.status_code == 200, own.text
    assert own.json()["orders_open"] == 0
    assert own.json()["orders_today"] == 0
    assert own.json()["timezone"] == "Asia/Dubai"
    hidden = client.get(f"/api/v1/sales-orders/{old.json()['id']}/events", headers=pinned)
    assert hidden.status_code == 404
    zone = client.put("/api/v1/settings/timezone", headers=pinned, json={"timezone": "Asia/Tokyo"})
    assert zone.status_code == 403


def test_today_follows_the_tenant_timezone_across_midnight(client, session, monkeypatch) -> None:
    """20:30 UTC is still the 12th in Los Angeles and already the 13th in Tokyo. Both branches use that one clock."""
    seed(client)
    headers, _user = admin(client)
    customer = create_customer(client, headers, credit_limit_cents=10_000_000)
    saved = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 1}], confirm=True)
    assert saved.status_code == 201, saved.text
    stored = session.get(SalesOrder, uuid.UUID(saved.json()["id"]))
    # 10:00 UTC on the 12th: 02:00 in Los Angeles (still the 12th) and 19:00 in Tokyo (still the 12th,
    # while Tokyo's "now" below has already moved to the 13th).
    instant = datetime(2026, 11, 12, 10, 0, tzinfo=UTC)
    stored.created_at = instant
    session.add(
        DeliveryNote(
            number="DN-TZ-1",
            order_id=stored.id,
            store_id=stored.store_id,
            status="DELIVERED",
            delivered_at=instant,
            receiver_name="Noura",
        )
    )
    session.commit()
    monkeypatch.setattr(sales_order_service, "_now", lambda: datetime(2026, 11, 12, 20, 30, tzinfo=UTC))

    tokyo = client.put("/api/v1/settings/timezone", headers=headers, json={"timezone": "Asia/Tokyo"})
    assert tokyo.status_code == 200, tokyo.text
    assert tokyo.json()["timezone"] == "Asia/Tokyo"
    east = client.get("/api/v1/sales-orders/board", headers=headers)
    assert east.status_code == 200, east.text
    assert east.json()["orders_today"] == 0
    assert east.json()["delivered_today"] == 0
    assert east.json()["timezone"] == "Asia/Tokyo"

    west = client.put("/api/v1/settings/timezone", headers=headers, json={"timezone": "America/Los_Angeles"})
    assert west.status_code == 200, west.text
    pacific = client.get("/api/v1/sales-orders/board", headers=headers).json()
    assert (pacific["orders_today"], pacific["delivered_today"], pacific["timezone"]) == (1, 1, "America/Los_Angeles")
    unknown = client.put("/api/v1/settings/timezone", headers=headers, json={"timezone": "Not/Azone"})
    assert unknown.status_code == 422


def test_board_pages_past_three_hundred_without_repeating_a_row(client, session) -> None:
    seed(client)
    headers, _ = admin(client)
    customer = create_customer(client, headers)
    created = create(client, headers, customer["id"], [{"product_id": CABLE, "quantity": 1}])
    assert created.status_code == 201, created.text
    sample = session.get(SalesOrder, uuid.UUID(created.json()["id"]))
    assert sample is not None
    for index in range(320):
        session.add(
            SalesOrder(
                tenant_id=sample.tenant_id,
                number=f"BULK-{index:04d}",
                store_id=sample.store_id,
                customer_id=sample.customer_id,
                status="CONFIRMED",
                currency=sample.currency,
                source="manual",
                channel_ref=f"bulk-{index}",
            )
        )
    session.commit()
    first = client.get("/api/v1/sales-orders/board", headers=headers, params={"page": 1, "page_size": 100})
    assert first.status_code == 200, first.text
    body = first.json()
    assert body["total"] >= 320
    assert body["page"] == 1 and body["page_size"] == 100
    assert len(body["rows"]) == 100
    assert body["has_next"] is True and body["has_previous"] is False
    second = client.get("/api/v1/sales-orders/board", headers=headers, params={"page": 2, "page_size": 100}).json()
    assert set(row["id"] for row in body["rows"]).isdisjoint(row["id"] for row in second["rows"])
    last_page = (body["total"] + 99) // 100
    last = client.get(
        "/api/v1/sales-orders/board", headers=headers, params={"page": last_page, "page_size": 100}
    ).json()
    assert last["has_next"] is False and len(last["rows"]) == body["total"] - (last_page - 1) * 100
    huge = client.get("/api/v1/sales-orders/board", headers=headers, params={"page_size": 500})
    assert huge.status_code == 422
