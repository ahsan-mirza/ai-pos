"""Waiter rounds, guest attach, and the live table socket."""

import uuid

from tests.test_capabilities import change_profile
from tests.test_orders import settle
from tests.test_returns import API_KEY, CABLE_ID, STORE_ID, admin_token, bearer, device, push, seed_catalog
from tests.wsutil import authed


def _table(client, token: str) -> dict:
    floor = client.post("/api/v1/dining/areas", headers=bearer(token), json={"store_id": STORE_ID, "name": "Terrace"})
    assert floor.status_code == 201, floor.text
    area = floor.json()["areas"][0]
    tables = client.post(
        "/api/v1/dining/tables", headers=bearer(token), json={"area_id": area["id"], "label": "T4", "seats": 4}
    )
    assert tables.status_code == 201, tables.text
    return tables.json()["areas"][0]["tables"][0]


def test_a_free_table_can_be_deleted_and_an_open_one_cannot(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    floor = client.post("/api/v1/dining/areas", headers=bearer(token), json={"store_id": STORE_ID, "name": "Main hall"})
    assert floor.status_code == 201, floor.text
    area_id = floor.json()["areas"][0]["id"]
    created = client.post(
        "/api/v1/dining/tables", headers=bearer(token), json={"area_id": area_id, "label": "T9", "seats": 2}
    )
    assert created.status_code == 201, created.text
    table_id = next(item["id"] for area in created.json()["areas"] if area["id"] == area_id for item in area["tables"])
    removed = client.delete(f"/api/v1/dining/tables/{table_id}", headers=bearer(token))
    assert removed.status_code == 204, removed.text
    after = client.get("/api/v1/dining/floor", headers=device(), params={"store_id": STORE_ID}).json()
    assert all(item["id"] != table_id for area in after["areas"] for item in area["tables"])

    again = client.post(
        "/api/v1/dining/tables", headers=bearer(token), json={"area_id": area_id, "label": "T9", "seats": 2}
    )
    table_id = next(item["id"] for area in again.json()["areas"] if area["id"] == area_id for item in area["tables"])
    started = client.post(f"/api/v1/fnb/tables/{table_id}/session/start", headers=device(), json={"covers": 2})
    assert started.status_code == 200, started.text
    blocked = client.delete(f"/api/v1/dining/tables/{table_id}", headers=bearer(token))
    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "table_in_use"


def test_electronics_cannot_open_a_table_session(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    blocked = client.put(
        "/api/v1/settings/profile",
        headers=bearer(token),
        json={"business_profile": "electronics_wholesale", "capabilities": ["open_orders", "tables"]},
    )
    assert blocked.status_code == 422, blocked.text
    assert blocked.json()["error"]["code"] == "module_not_available"
    started = client.post(
        f"/api/v1/fnb/tables/{uuid.uuid4()}/session/start",
        headers=device(),
        json={"covers": 2},
    )
    assert started.status_code == 403
    assert started.json()["error"]["code"] == "capability_disabled"


def test_waiter_rounds_reach_the_cashier_and_payment_closes_the_table(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    table = _table(client, token)
    menu = client.get("/api/v1/fnb/menu", headers=device(), params={"store_id": STORE_ID})
    assert menu.status_code == 200, menu.text
    assert any(item["id"] == CABLE_ID for item in menu.json()["items"])

    with authed(client, f"/api/v1/ws/stores/{STORE_ID}/tables?role=customer", API_KEY, "customer") as socket:
        started = client.post(
            f"/api/v1/fnb/tables/{table['id']}/session/start",
            headers=device(),
            json={"phone": "0551234567", "covers": 3},
        )
        assert started.status_code == 200, started.text
        session = started.json()
        assert session["status"] == "OCCUPIED"
        assert session["phone"] == "+971551234567"
        assert session["customer_name"] == "Guest +971551234567"
        assert session["order"]["covers"] == 3
        order_id = session["order"]["id"]

        again = client.post(
            f"/api/v1/fnb/tables/{table['id']}/session/start",
            headers=device(),
            json={"phone": "0551234567"},
        )
        assert again.json()["order"]["id"] == order_id

        round_id = str(uuid.uuid4())
        body = {"client_round_id": round_id, "items": [{"product_id": CABLE_ID, "quantity": 1, "note": "Less spice"}]}
        first = client.post(f"/api/v1/fnb/tables/{table['id']}/orders/add-round", headers=device(), json=body)
        assert first.status_code == 200, first.text
        assert len(first.json()["order"]["items"]) == 1
        assert first.json()["order"]["items"][0]["sent_at"] is not None
        added = socket.receive_json()
        assert added["type"] == "TABLE_ITEMS_ADDED"
        assert added["table_label"] == "T4"
        assert added["order_id"] == order_id
        assert added["items"][0]["quantity"] == 1
        progress = socket.receive_json()
        assert progress["type"] == "ORDER_STATUS_CHANGED"
        assert progress["status"] == "preparing"
        assert progress["kitchen_status"] == "new"
        assert progress["order_id"] == order_id
        assert progress["table_id"] == table["id"]
        assert progress["item_ids"] == [added["items"][0]["id"]]

        retry = client.post(f"/api/v1/fnb/tables/{table['id']}/orders/add-round", headers=device(), json=body)
        assert retry.status_code == 200, retry.text
        assert len(retry.json()["order"]["items"]) == 1

        second = client.post(
            f"/api/v1/fnb/tables/{table['id']}/orders/add-round",
            headers=device(),
            json={"items": [{"product_id": CABLE_ID, "quantity": 2}]},
        )
        assert second.status_code == 200, second.text
        assert len(second.json()["order"]["items"]) == 2
        assert socket.receive_json()["type"] == "TABLE_ITEMS_ADDED"
        assert socket.receive_json()["type"] == "ORDER_STATUS_CHANGED"

        active = client.get(f"/api/v1/fnb/tables/{table['id']}/active-session", headers=device())
        assert active.status_code == 200
        order = active.json()["order"]
        assert order["open_cents"] == sum(item["unit_price_cents"] * item["quantity"] for item in order["items"])

        paid = push(
            client,
            "sale",
            settle(order, [item["id"] for item in order["items"]]),
            occurred_at="2026-11-18T08:00:00Z",
        )
        assert paid.status_code == 200, paid.text
        closed = socket.receive_json()
        assert closed["type"] == "TABLE_SESSION_CLOSED"
        assert closed["table_id"] == table["id"]
        assert client.get(f"/api/v1/fnb/tables/{table['id']}/active-session", headers=device()).status_code == 404


def test_walk_in_guest_skips_the_customer_profile(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    table = _table(client, token)
    started = client.post(f"/api/v1/fnb/tables/{table['id']}/session/start", headers=device(), json={"covers": 1})
    assert started.status_code == 200, started.text
    body = started.json()
    assert body["phone"] is None
    assert body["customer_name"] == "Walk-in guest"
    assert body["order"]["customer_id"] is None


def test_guest_can_call_a_waiter_and_request_the_bill(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    table = _table(client, token)
    menu = client.get("/api/v1/fnb/menu", headers=device(), params={"store_id": STORE_ID})
    assert menu.status_code == 200, menu.text
    dish = next(item for item in menu.json()["items"] if item["id"] == CABLE_ID)
    assert "image_url" in dish and isinstance(dish["currency"], str) and dish["price_cents"] > 0

    started = client.post(f"/api/v1/fnb/tables/{table['id']}/session/start", headers=device(), json={"covers": 2})
    assert started.status_code == 200, started.text
    order = started.json()["order"]
    with authed(client, f"/api/v1/ws/stores/{STORE_ID}/tables?role=customer", API_KEY, "customer") as socket:
        called = client.post(f"/api/v1/fnb/tables/{table['id']}/call-waiter", headers=device())
        assert called.status_code == 200, called.text
        event = socket.receive_json()
        assert event["type"] == "CALL_WAITER"
        assert event["table_label"] == table["label"]
        assert "waiter" in event["message"]

        bill = client.post(f"/api/v1/fnb/tables/{table['id']}/request-bill", headers=device())
        assert bill.status_code == 200, bill.text
        assert bill.json()["order"]["bill_requested_at"] is not None
        requested = socket.receive_json()
        assert requested["type"] == "BILL_REQUESTED"
        assert requested["order_id"] == order["id"]


def _until(socket, kind: str, limit: int = 8) -> dict:
    last = None
    for _ in range(limit):
        last = socket.receive_json()
        if last["type"] == kind:
            return last
    raise AssertionError(f"expected {kind}, last event was {last}")


def test_guest_socket_alerts_reach_pos_terminals(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    table = _table(client, token)
    started = client.post(f"/api/v1/fnb/tables/{table['id']}/session/start", headers=device(), json={"covers": 2})
    assert started.status_code == 200, started.text

    pos_url = f"/api/v1/ws/stores/{STORE_ID}/tables?role=pos"
    guest_url = f"/api/v1/ws/stores/{STORE_ID}/tables?role=customer"
    with authed(client, pos_url, API_KEY, "pos") as pos, authed(client, guest_url, API_KEY, "customer") as guest:
        guest.send_json({"type": "table:call-waiter", "tableId": table["id"], "tableName": table["label"]})
        called = _until(pos, "pos:table-alert")
        assert called["alert"] == "call-waiter"
        assert called["tableId"] == table["id"]
        assert called["tableName"] == table["label"]
        assert called["totalAmount"] is None
        guest_event = guest.receive_json()
        assert guest_event["type"] == "CALL_WAITER"

        guest.send_json(
            {"type": "table:request-bill", "tableId": table["id"], "tableName": table["label"], "totalAmount": 1}
        )
        bill = _until(pos, "pos:table-alert")
        assert bill["alert"] == "request-bill"
        assert bill["tableName"] == table["label"]
        assert isinstance(bill["totalAmount"], int)

        pos.send_json({"type": "pos:table-alert-ack", "alertId": bill["id"], "tableId": table["id"]})
        cleared = _until(pos, "pos:table-alert-cleared")
        assert cleared["alertId"] == bill["id"]
        assert cleared["tableId"] == table["id"]


def test_a_register_can_create_a_table_with_its_own_id(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    area_id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    table_id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
    created_area = client.post(
        "/api/v1/dining/areas",
        headers=device(),
        json={"id": area_id, "store_id": STORE_ID, "name": "Main Hall"},
    )
    assert created_area.status_code == 201, created_area.text
    created = client.post(
        "/api/v1/dining/tables",
        headers=device(),
        json={
            "id": table_id,
            "area_id": area_id,
            "label": "T-13",
            "seats": 4,
            "shape": "square",
            "x": 3,
            "y": 1,
            "w": 2,
            "h": 2,
        },
    )
    assert created.status_code == 201, created.text
    table = next(item for area in created.json()["areas"] for item in area["tables"] if item["id"] == table_id)
    assert table["label"] == "T-13"
    again = client.post(
        "/api/v1/dining/tables",
        headers=device(),
        json={"id": table_id, "area_id": area_id, "label": "T-13", "seats": 6, "revision": table["revision"]},
    )
    assert again.status_code == 201, again.text
    updated = next(item for area in again.json()["areas"] for item in area["tables"] if item["id"] == table_id)
    assert updated["seats"] == 6
    assert updated["revision"] == table["revision"] + 1


def test_stale_floor_put_is_rejected_and_matching_revision_succeeds(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    created = client.post(
        "/api/v1/dining/areas", headers=bearer(token), json={"store_id": STORE_ID, "name": "Main hall"}
    )
    assert created.status_code == 201, created.text
    area = created.json()["areas"][0]
    tables = client.post(
        "/api/v1/dining/tables", headers=bearer(token), json={"area_id": area["id"], "label": "T2", "seats": 4}
    )
    assert tables.status_code == 201, tables.text
    table = next(item for row in tables.json()["areas"] for item in row["tables"] if item["label"] == "T2")
    assert table["revision"] == 1
    first = client.put(
        f"/api/v1/dining/tables/{table['id']}",
        headers=bearer(token),
        json={
            "area_id": table["area_id"],
            "label": "T2",
            "seats": 6,
            "shape": table["shape"],
            "x": table["x"],
            "y": table["y"],
            "w": table["w"],
            "h": table["h"],
            "is_active": True,
            "revision": 1,
        },
    )
    assert first.status_code == 200, first.text
    saved = next(item for row in first.json()["areas"] for item in row["tables"] if item["id"] == table["id"])
    assert saved["seats"] == 6
    assert saved["revision"] == 2
    stale = client.put(
        f"/api/v1/dining/tables/{table['id']}",
        headers=bearer(token),
        json={
            "area_id": table["area_id"],
            "label": "T2",
            "seats": 8,
            "shape": table["shape"],
            "x": table["x"],
            "y": table["y"],
            "w": table["w"],
            "h": table["h"],
            "is_active": True,
            "revision": 1,
        },
    )
    assert stale.status_code == 409, stale.text
    assert stale.json()["error"]["code"] == "conflict"
    assert stale.json()["error"]["details"]["revision"] == 2
    current = client.get("/api/v1/dining/floor", headers=device(), params={"store_id": STORE_ID}).json()
    kept = next(item for row in current["areas"] for item in row["tables"] if item["id"] == table["id"])
    assert kept["seats"] == 6
    matching = client.put(
        f"/api/v1/dining/tables/{table['id']}",
        headers=bearer(token),
        json={
            "area_id": table["area_id"],
            "label": "Patio 2",
            "seats": 6,
            "shape": table["shape"],
            "x": table["x"],
            "y": table["y"],
            "w": table["w"],
            "h": table["h"],
            "is_active": True,
            "revision": 2,
        },
    )
    assert matching.status_code == 200, matching.text
    renamed = next(item for row in matching.json()["areas"] for item in row["tables"] if item["id"] == table["id"])
    assert renamed["label"] == "Patio 2"
    assert renamed["revision"] == 3
    area_now = next(row for row in matching.json()["areas"] if row["id"] == area["id"])
    stale_area = client.put(
        f"/api/v1/dining/areas/{area['id']}",
        headers=bearer(token),
        json={
            "store_id": STORE_ID,
            "name": "Wrong room",
            "position": area_now["position"],
            "is_active": True,
            "revision": area_now["revision"] + 5,
        },
    )
    assert stale_area.status_code == 409, stale_area.text
    renamed_area = client.put(
        f"/api/v1/dining/areas/{area['id']}",
        headers=bearer(token),
        json={
            "store_id": STORE_ID,
            "name": "Terrace",
            "position": area_now["position"],
            "is_active": True,
            "revision": area_now["revision"],
        },
    )
    assert renamed_area.status_code == 200, renamed_area.text
    assert next(row for row in renamed_area.json()["areas"] if row["id"] == area["id"])["name"] == "Terrace"


def test_a_register_put_with_an_integer_revision_updates_the_table(client) -> None:
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    created = client.post(
        "/api/v1/dining/areas", headers=device(), json={"store_id": STORE_ID, "name": "Main hall"}
    )
    assert created.status_code == 201, created.text
    area = created.json()["areas"][0]
    tables = client.post(
        "/api/v1/dining/tables",
        headers=device(),
        json={"area_id": area["id"], "label": "T10", "seats": 4, "revision": 1},
    )
    assert tables.status_code == 201, tables.text
    table = next(item for row in tables.json()["areas"] for item in row["tables"] if item["label"] == "T10")
    updated = client.put(
        f"/api/v1/dining/tables/{table['id']}",
        headers=device(),
        json={
            "area_id": table["area_id"],
            "label": "T10",
            "seats": 6,
            "shape": table["shape"],
            "x": table["x"],
            "y": table["y"],
            "w": table["w"],
            "h": table["h"],
            "is_active": True,
            "revision": table["revision"],
        },
    )
    assert updated.status_code == 200, updated.text
    saved = next(item for row in updated.json()["areas"] for item in row["tables"] if item["id"] == table["id"])
    assert saved["seats"] == 6
    assert saved["revision"] == table["revision"] + 1


def test_a_pos_token_can_update_a_table(client) -> None:
    """Register unlock issues a pos-scoped token. Floor writes must accept that token."""
    seed_catalog(client)
    token = admin_token(client)
    assert change_profile(client, bearer(token), "restaurant").status_code == 200
    created = client.post(
        "/api/v1/dining/areas", headers=device(), json={"store_id": STORE_ID, "name": "Main hall"}
    )
    assert created.status_code == 201, created.text
    area = created.json()["areas"][0]
    tables = client.post(
        "/api/v1/dining/tables",
        headers=device(),
        json={"area_id": area["id"], "label": "T11", "seats": 4, "revision": 1},
    )
    assert tables.status_code == 201, tables.text
    table = next(item for row in tables.json()["areas"] for item in row["tables"] if item["label"] == "T11")
    pin = client.post(
        "/api/v1/auth/login-pin",
        json={"username": "admin", "pin": "2468"},
        headers=device(),
    )
    assert pin.status_code == 200, pin.text
    assert pin.json()["scope"] == "pos"
    headers = {**bearer(pin.json()["access_token"]), **device()}
    updated = client.put(
        f"/api/v1/dining/tables/{table['id']}",
        headers=headers,
        json={
            "area_id": table["area_id"],
            "label": "T11",
            "seats": 5,
            "shape": table["shape"],
            "x": table["x"],
            "y": table["y"],
            "w": table["w"],
            "h": table["h"],
            "is_active": True,
            "revision": table["revision"],
        },
    )
    assert updated.status_code == 200, updated.text
    saved = next(item for row in updated.json()["areas"] for item in row["tables"] if item["id"] == table["id"])
    assert saved["seats"] == 5
