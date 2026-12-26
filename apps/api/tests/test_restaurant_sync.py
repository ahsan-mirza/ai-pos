"""Menu and floor share the catalogue feed. A second till's lines join the open table order."""

import uuid

from tests.test_orders import CASHIER_ID, STORE_ID, line, settle, setup
from tests.test_returns import bearer, device, push
from tests.test_terminal_activation import _key

MARINA = "00000000-0000-4000-8000-0000000000b6"


def _till(client, headers, store_id: str, code: str) -> dict[str, str]:
    created = client.post(
        "/api/v1/devices", headers=headers, json={"store_id": store_id, "code": code, "name": code}
    )
    assert created.status_code == 201, created.text
    device_id = created.json()["device"]["id"]
    activated = client.post(
        "/api/v1/terminals/activate",
        json={"activation_key": _key(client, headers, device_id), "machine_name": code},
    )
    assert activated.status_code == 200, activated.text
    return {"X-Terminal-Token": activated.json()["device_token"]}


def _cursor(client, auth: dict[str, str]) -> str:
    started = client.post("/api/v1/terminals/bootstrap/sessions", headers=auth)
    assert started.status_code == 200, started.text
    page = client.get(
        f"/api/v1/terminals/bootstrap/sessions/{started.json()['session_id']}/pages",
        headers=auth,
        params={"dataset": "floor", "after_position": -1, "limit": 50},
    )
    assert page.status_code == 200, page.text
    assert page.json()["done"] is True
    return page.json()["cursor"]


def test_menu_reaches_both_branches_and_floor_stays_on_its_branch(client) -> None:
    token, _table = setup(client)
    headers = bearer(token)
    created = push(client, "store", {"id": MARINA, "code": "MARINA", "name": "Marina Restaurant", "currency": "USD"})
    assert created.status_code == 200, created.text
    downtown = _till(client, headers, STORE_ID, "DTA")
    marina = _till(client, headers, MARINA, "MRA")
    downtown_cursor = _cursor(client, downtown)
    marina_cursor = _cursor(client, marina)
    group = client.post(
        "/api/v1/menu/modifier-groups",
        headers=headers,
        json={
            "name": "Oat milk",
            "min_select": 0,
            "max_select": 1,
            "options": [{"name": "Oat", "price_delta_cents": 200}],
        },
    )
    assert group.status_code == 201, group.text
    area = client.post(
        "/api/v1/dining/areas", headers=headers, json={"store_id": MARINA, "name": "Marina Room"}
    )
    assert area.status_code == 201, area.text

    downtown_pull = client.get(
        "/api/v1/terminals/bootstrap/pull", headers=downtown, params={"cursor": downtown_cursor, "limit": 50}
    )
    assert downtown_pull.status_code == 200, downtown_pull.text
    downtown_body = downtown_pull.text
    assert "Oat milk" in downtown_body
    assert "Marina Room" not in downtown_body
    downtown_changes = downtown_pull.json()["changes"]
    assert any(change["operation"] == "omit" and change["dataset"] == "floor" for change in downtown_changes)

    marina_pull = client.get(
        "/api/v1/terminals/bootstrap/pull", headers=marina, params={"cursor": marina_cursor, "limit": 50}
    )
    assert marina_pull.status_code == 200, marina_pull.text
    assert "Marina Room" in marina_pull.text
    assert "Oat milk" in marina_pull.text


def test_same_table_items_merge_into_the_open_order(client) -> None:
    token, table = setup(client)
    headers = bearer(token)
    first = {
        "id": str(uuid.uuid4()),
        "store_id": STORE_ID,
        "table_id": table["id"],
        "covers": 2,
        "opened_by_id": CASHIER_ID,
        "opened_at": "2026-11-21T08:00:00Z",
        "items": [line()],
    }
    opened = client.post(
        "/api/v1/sync/push",
        headers=device(),
        json={
            "device_id": "till-a",
            "events": [
                {
                    "idempotency_key": f"order-{first['id']}",
                    "entity_type": "open_order",
                    "operation": "upsert",
                    "payload": first,
                    "occurred_at": "2026-11-21T08:00:00Z",
                }
            ],
        },
    )
    assert opened.status_code == 200, opened.text
    assert opened.json()["results"][0]["status"] == "applied"
    second_item = line()
    second = {
        "id": str(uuid.uuid4()),
        "store_id": STORE_ID,
        "table_id": table["id"],
        "covers": 1,
        "opened_by_id": CASHIER_ID,
        "opened_at": "2026-11-21T08:05:00Z",
        "items": [second_item],
    }
    event = {
        "idempotency_key": f"order-{second['id']}",
        "entity_type": "open_order",
        "operation": "upsert",
        "payload": second,
        "occurred_at": "2026-11-21T08:05:00Z",
    }
    held = client.post("/api/v1/sync/push", headers=device(), json={"device_id": "till-b", "events": [event]})
    assert held.status_code == 200, held.text
    assert held.json()["results"][0]["status"] == "applied"
    assert held.json()["results"][0].get("conflict_id") is None
    again = client.post("/api/v1/sync/push", headers=device(), json={"device_id": "till-b", "events": [event]})
    assert again.json()["results"][0]["status"] == "duplicate"
    primary = client.get(f"/api/v1/orders/{first['id']}", headers=device()).json()
    missing = client.get(f"/api/v1/orders/{second['id']}", headers=device())
    assert primary["status"] == "OPEN" and primary["table_id"] == table["id"]
    assert {item["id"] for item in primary["items"]} == {first["items"][0]["id"], second_item["id"]}
    assert missing.status_code == 404
    conflicts = client.get(
        "/api/v1/orders/table-conflicts",
        headers=headers,
        params={"store_id": STORE_ID},
    )
    assert conflicts.json() == []


def test_closed_order_rejects_later_offline_lines(client) -> None:
    _token, table = setup(client)
    first_item = line()
    order_id = str(uuid.uuid4())
    opened = {
        "id": order_id,
        "store_id": STORE_ID,
        "table_id": table["id"],
        "covers": 2,
        "opened_by_id": CASHIER_ID,
        "opened_at": "2026-11-21T08:00:00Z",
        "items": [first_item],
    }
    created = client.post(
        "/api/v1/sync/push",
        headers=device(),
        json={
            "device_id": "till-a",
            "events": [
                {
                    "idempotency_key": f"order-{order_id}",
                    "entity_type": "open_order",
                    "operation": "upsert",
                    "payload": opened,
                    "occurred_at": "2026-11-21T08:00:00Z",
                }
            ],
        },
    )
    assert created.status_code == 200, created.text
    current = client.get(f"/api/v1/orders/{order_id}", headers=device()).json()
    paid = push(client, "sale", settle(current, [first_item["id"]]))
    assert paid.status_code == 200, paid.text
    closed = client.get(f"/api/v1/orders/{order_id}", headers=device()).json()
    assert closed["status"] != "OPEN"
    extra = line()
    later = {
        **opened,
        "items": [first_item, extra],
    }
    rejected = client.post(
        "/api/v1/sync/push",
        headers=device(),
        json={
            "device_id": "till-b",
            "events": [
                {
                    "idempotency_key": f"order-{order_id}-late",
                    "entity_type": "open_order",
                    "operation": "upsert",
                    "payload": later,
                    "occurred_at": "2026-11-21T08:10:00Z",
                }
            ],
        },
    )
    assert rejected.status_code == 422, rejected.text
    assert rejected.json()["error"]["code"] == "sync_rejected"
    unchanged = client.get(f"/api/v1/orders/{order_id}", headers=device()).json()
    assert {item["id"] for item in unchanged["items"]} == {first_item["id"]}
    assert extra["id"] not in {item["id"] for item in unchanged["items"]}


def test_takeaway_open_order_with_offline_tag_is_idempotent(client) -> None:
    token, _table = setup(client)
    category = client.post("/api/v1/categories", headers=bearer(token), json={"name": f"Tag {uuid.uuid4().hex[:8]}"})
    assert category.status_code in (200, 201), category.text
    dish = client.post(
        "/api/v1/inventory/products",
        headers=bearer(token),
        json={
            "sku": f"ZING-{uuid.uuid4().hex[:8]}",
            "barcode": f"29{uuid.uuid4().hex[:8]}",
            "name": "Zinger Burger",
            "category_id": category.json()["id"],
            "price_cents": 1200,
            "item_type": "MADE_TO_ORDER",
            "sell_without_recipe": True,
            "opening_quantity": 0,
        },
    )
    assert dish.status_code in (200, 201), dish.text
    order_id = str(uuid.uuid4())
    item = {
        **line(),
        "product_id": dish.json()["id"],
        "unit_price_cents": 1200,
        "skip_recipe": True,
        "price_option_id": None,
        "modifiers": [],
        "note": None,
        "sent_at": None,
        "voided_at": None,
        "void_reason": None,
        "seat": None,
    }
    payload = {
        "id": order_id,
        "store_id": STORE_ID,
        "service_type": "TAKEAWAY",
        "table_id": None,
        "covers": 1,
        "name": "Stock Check",
        "note": None,
        "delivery_phone": None,
        "delivery_address": None,
        "opened_by_id": CASHIER_ID,
        "opened_at": "2026-12-26T10:48:17Z",
        "display_tag": "TW-DA11-001",
        "items": [item],
    }
    event = {
        "idempotency_key": f"open_order-{order_id}-1",
        "entity_type": "open_order",
        "operation": "upsert",
        "payload": payload,
        "occurred_at": "2026-12-26T10:48:17Z",
    }
    first = client.post("/api/v1/sync/push", headers=device(), json={"device_id": "till-a", "events": [event]})
    assert first.status_code == 200, first.text
    assert first.json()["results"][0]["status"] == "applied"
    again = client.post("/api/v1/sync/push", headers=device(), json={"device_id": "till-a", "events": [event]})
    assert again.status_code == 200, again.text
    assert again.json()["results"][0]["status"] == "duplicate"
    stored = client.get(f"/api/v1/orders/{order_id}", headers=device())
    assert stored.status_code == 200, stored.text
    body = stored.json()
    assert body["service_type"] == "TAKEAWAY"
    assert body["display_tag"] == "TW-DA11-001"
    assert body["items"][0]["id"] == item["id"]


def test_a_pos_super_admin_token_can_push_a_takeaway_open_order(client) -> None:
    token, _table = setup(client)
    category = client.post("/api/v1/categories", headers=bearer(token), json={"name": f"Tag {uuid.uuid4().hex[:8]}"})
    assert category.status_code in (200, 201), category.text
    dish = client.post(
        "/api/v1/inventory/products",
        headers=bearer(token),
        json={
            "sku": f"ZING-{uuid.uuid4().hex[:8]}",
            "barcode": f"29{uuid.uuid4().hex[:8]}",
            "name": "Zinger Burger",
            "category_id": category.json()["id"],
            "price_cents": 1200,
            "item_type": "MADE_TO_ORDER",
            "sell_without_recipe": True,
            "opening_quantity": 0,
        },
    )
    assert dish.status_code in (200, 201), dish.text
    pin = client.post(
        "/api/v1/auth/login-pin",
        json={"username": "admin", "pin": "2468"},
        headers=device(),
    )
    assert pin.status_code == 200, pin.text
    assert pin.json()["scope"] == "pos"
    order_id = str(uuid.uuid4())
    item = {
        **line(),
        "product_id": dish.json()["id"],
        "unit_price_cents": 1200,
        "skip_recipe": True,
        "price_option_id": None,
        "modifiers": [],
        "note": None,
        "sent_at": None,
        "voided_at": None,
        "void_reason": None,
        "seat": None,
    }
    payload = {
        "id": order_id,
        "store_id": STORE_ID,
        "service_type": "TAKEAWAY",
        "table_id": None,
        "covers": 1,
        "name": "Stock Check",
        "note": None,
        "delivery_phone": None,
        "delivery_address": None,
        "opened_by_id": CASHIER_ID,
        "opened_at": "2026-12-26T10:48:17Z",
        "display_tag": "TW-DA11-002",
        "items": [item],
    }
    event = {
        "idempotency_key": f"open_order-{order_id}-1",
        "entity_type": "open_order",
        "operation": "upsert",
        "payload": payload,
        "occurred_at": "2026-12-26T10:48:17Z",
    }
    headers = {**bearer(pin.json()["access_token"]), **device()}
    pushed = client.post("/api/v1/sync/push", headers=headers, json={"device_id": "till-a", "events": [event]})
    assert pushed.status_code == 200, pushed.text
    assert pushed.json()["results"][0]["status"] == "applied"
