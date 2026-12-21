"""Business-wide POS PIN sessions can edit till rules, modules, and roles like Business Pro."""

from test_returns import admin_token, bearer, device


def _pos_admin(client) -> str:
    pin = client.post("/api/v1/auth/login-pin", json={"username": "admin", "pin": "2468"}, headers=device())
    assert pin.status_code == 200, pin.text
    return pin.json()["access_token"]


def test_pos_admin_updates_pos_policy_and_modules(client) -> None:
    token = _pos_admin(client)
    headers = bearer(token)
    current = client.get("/api/v1/settings", headers=device()).json()
    policy = current["pos_policy"]
    policy["discounts"]["default_limit_bps"] = 1500
    saved = client.put("/api/v1/settings/pos-policy", headers=headers, json=policy)
    assert saved.status_code == 200, saved.text
    assert saved.json()["pos_policy"]["discounts"]["default_limit_bps"] == 1500

    modules = dict(current["module_settings"])
    bags = dict(modules.get("bags") or {})
    bags["enabled"] = True
    bags["fee_cents"] = 100
    modules["bags"] = bags
    updated = client.put("/api/v1/settings/modules", headers=headers, json=modules)
    assert updated.status_code == 200, updated.text
    assert updated.json()["module_settings"]["bags"]["enabled"] is True
    assert updated.json()["module_settings"]["bags"]["fee_cents"] == 100

    assert client.put("/api/v1/settings/pos-policy", headers=device(), json=policy).status_code == 403


def test_pos_admin_creates_and_updates_roles(client) -> None:
    token = _pos_admin(client)
    headers = bearer(token)
    catalog = client.get("/api/v1/roles/permissions", headers=headers)
    assert catalog.status_code == 200, catalog.text
    created = client.post(
        "/api/v1/roles",
        headers=headers,
        json={"name": "POS Floor Lead", "description": "From register", "permissions": ["pos:access", "pos:discount"]},
    )
    assert created.status_code == 201, created.text
    role = created.json()
    patched = client.patch(
        f"/api/v1/roles/{role['id']}",
        headers=headers,
        json={"description": "Updated on POS", "max_discount_bps": 2000},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["description"] == "Updated on POS"
    assert patched.json()["max_discount_bps"] == 2000
    assert client.delete(f"/api/v1/roles/{role['id']}", headers=headers).status_code == 204

    portal = admin_token(client)
    assert client.get("/api/v1/roles", headers=bearer(portal)).status_code == 200
