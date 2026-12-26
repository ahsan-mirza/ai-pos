//! Open restaurant orders kept in SQLite so the floor, tabs, and kitchen send keep working offline.

use std::collections::HashSet;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};

use crate::api_cache::{chrono_now, new_id};
use crate::db::{insert_events, Db, QueuedEvent};
use crate::sync::DesktopConfig;

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS local_orders (
            id TEXT PRIMARY KEY,
            store_id TEXT NOT NULL,
            status TEXT NOT NULL,
            payload TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_local_orders_store ON local_orders(store_id, status);
        ",
    )
    .map_err(|err| err.to_string())
}

pub fn remember_list(db: &Db, store_id: &str, orders: &[Value]) -> Result<(), String> {
    let now = chrono_now();
    db.transaction(|tx| {
        tx.execute(
            "DELETE FROM local_orders WHERE store_id = ?1 AND status = 'OPEN'",
            params![store_id],
        )
        .map_err(|err| err.to_string())?;
        for order in orders {
            put_tx(tx, order, &now)?;
        }
        Ok(())
    })
}

pub fn remember(db: &Db, order: &Value) -> Result<(), String> {
    let now = chrono_now();
    db.transaction(|tx| put_tx(tx, order, &now))
}

fn put_tx(tx: &rusqlite::Transaction<'_>, order: &Value, now: &str) -> Result<(), String> {
    let id = order.get("id").and_then(Value::as_str).unwrap_or("");
    if id.is_empty() {
        return Ok(());
    }
    let store_id = order.get("store_id").and_then(Value::as_str).unwrap_or("");
    let status = order.get("status").and_then(Value::as_str).unwrap_or("OPEN");
    tx.execute(
        "INSERT INTO local_orders (id, store_id, status, payload, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(id) DO UPDATE SET store_id = excluded.store_id, status = excluded.status,
           payload = excluded.payload, updated_at = excluded.updated_at",
        params![id, store_id, status, order.to_string(), now],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

/// Background pull of open orders into SQLite. Screens read `list_open` and never call this.
pub fn pull(db: &Db, config: &DesktopConfig) -> Result<(), String> {
    let client = reqwest::blocking::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(2))
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|err| err.to_string())?;
    let url = format!(
        "{}/api/v1/orders?store_id={}&status=OPEN",
        config.api_base_url, config.store_id
    );
    let response = client
        .get(url)
        .headers(config.auth_headers())
        .send()
        .map_err(|err| err.to_string())?;
    if !response.status().is_success() {
        return Ok(());
    }
    let rows: Vec<Value> = response.json().map_err(|err| err.to_string())?;
    remember_open_pull(db, &config.store_id, &rows)
}

fn pending_open_order_ids(db: &Db) -> Result<HashSet<String>, String> {
    db.read(|conn| {
        let mut statement = conn
            .prepare("SELECT payload FROM sync_queue WHERE entity_type = 'open_order' AND status NOT IN ('synced', 'discarded')")
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|err| err.to_string())?;
        let mut ids = HashSet::new();
        for row in rows {
            let raw = row.map_err(|err| err.to_string())?;
            if let Ok(value) = serde_json::from_str::<Value>(&raw) {
                if let Some(id) = value.get("id").and_then(Value::as_str) {
                    if !id.is_empty() {
                        ids.insert(id.to_string());
                    }
                }
            }
        }
        Ok(ids)
    })
}

/// Writes the server's open list without dropping tabs this till still has queued.
fn remember_open_pull(db: &Db, store_id: &str, orders: &[Value]) -> Result<(), String> {
    let pending = pending_open_order_ids(db)?;
    let keep: HashSet<String> = orders
        .iter()
        .filter_map(|order| order.get("id").and_then(Value::as_str))
        .filter(|id| !id.is_empty())
        .map(str::to_string)
        .chain(pending)
        .collect();
    let now = chrono_now();
    db.transaction(|tx| {
        let local_ids: Vec<String> = {
            let mut statement = tx
                .prepare("SELECT id FROM local_orders WHERE store_id = ?1 AND status = 'OPEN'")
                .map_err(|err| err.to_string())?;
            let rows = statement
                .query_map(params![store_id], |row| row.get::<_, String>(0))
                .map_err(|err| err.to_string())?;
            rows.collect::<Result<Vec<_>, _>>().map_err(|err| err.to_string())?
        };
        for id in local_ids {
            if keep.contains(&id) {
                continue;
            }
            tx.execute("DELETE FROM local_orders WHERE id = ?1", params![id])
                .map_err(|err| err.to_string())?;
        }
        for order in orders {
            put_tx(tx, order, &now)?;
        }
        Ok(())
    })
}

pub fn list_open(db: &Db, store_id: &str) -> Result<Vec<Value>, String> {
    db.read(|conn| {
        let mut statement = conn
            .prepare("SELECT payload FROM local_orders WHERE store_id = ?1 AND status = 'OPEN' ORDER BY updated_at")
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(params![store_id], |row| row.get::<_, String>(0))
            .map_err(|err| err.to_string())?;
        let mut orders = Vec::new();
        for row in rows {
            let raw = row.map_err(|err| err.to_string())?;
            if let Ok(value) = serde_json::from_str::<Value>(&raw) {
                orders.push(value);
            }
        }
        Ok(orders)
    })
}

pub fn get(db: &Db, id: &str) -> Result<Option<Value>, String> {
    db.read(|conn| {
        let raw: Option<String> = conn
            .query_row(
                "SELECT payload FROM local_orders WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())?;
        match raw {
            Some(text) => serde_json::from_str(&text).map(Some).map_err(|err| err.to_string()),
            None => Ok(None),
        }
    })
}

pub fn serve_get(db: &Db, path: &str, store_id: &str) -> Result<Option<Value>, String> {
    let bare = path.split('?').next().unwrap_or(path);
    if bare == "/api/v1/orders" {
        return Ok(Some(Value::Array(list_open(db, store_id)?)));
    }
    if let Some(id) = bare.strip_prefix("/api/v1/orders/") {
        if !id.contains('/') && id != "table-conflicts" && id != "cod-pending" {
            return Ok(get(db, id)?);
        }
    }
    if bare == "/api/v1/orders/table-conflicts" || bare.starts_with("/api/v1/orders/table-conflicts") {
        return Ok(Some(json!([])));
    }
    if bare == "/api/v1/orders/cod-pending" {
        return Ok(Some(json!([])));
    }
    Ok(None)
}

pub fn apply_write(
    db: &Db,
    store_id: &str,
    user_id: &str,
    user_name: &str,
    method: &str,
    path: &str,
    body: &Value,
) -> Result<Option<Value>, String> {
    let bare = path.split('?').next().unwrap_or(path);
    if method == "POST" && bare == "/api/v1/orders" {
        let order = create(db, store_id, user_id, user_name, body)?;
        return Ok(Some(order));
    }
    let Some(rest) = bare.strip_prefix("/api/v1/orders/") else {
        return Ok(None);
    };
    let mut parts = rest.split('/');
    let Some(order_id) = parts.next() else {
        return Ok(None);
    };
    let action = parts.next().unwrap_or("");
    let item_id = parts.next();
    let item_action = parts.next().unwrap_or("");
    let mut order = get(db, order_id)?.ok_or_else(|| "This order is not saved on the register.".to_string())?;
    match (method, action, item_id, item_action) {
        ("POST", "items", None, "") => add_items(db, &mut order, body)?,
        ("POST", "items", Some(item), "quantity") => set_quantity(&mut order, item, body)?,
        ("POST", "send", None, "") => mark_sent(&mut order),
        ("POST", "bill", None, "") => {
            order["bill_requested_at"] = json!(chrono_now());
        }
        ("PATCH", "", None, "") => patch_order(&mut order, body),
        ("POST", "void", None, "") => void_order(&mut order, body),
        ("POST", "items", Some(item), "void") => void_item(&mut order, item, body),
        ("POST", "move", None, "") => {
            order["table_id"] = body.get("table_id").cloned().unwrap_or(Value::Null);
        }
        ("POST", "merge", None, "") => merge(db, &mut order, body)?,
        _ => return Ok(None),
    }
    bump(&mut order);
    remember(db, &order)?;
    queue(db, &order, user_id)?;
    Ok(Some(order))
}

fn create(db: &Db, store_id: &str, user_id: &str, user_name: &str, body: &Value) -> Result<Value, String> {
    let id = body
        .get("id")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(new_id);
    if let Some(existing) = get(db, &id)? {
        return Ok(existing);
    }
    let now = chrono_now();
    let table_id = body.get("table_id").cloned().unwrap_or(Value::Null);
    if let Some(table) = table_id.as_str() {
        if let Some(open) = list_open(db, store_id)?
            .into_iter()
            .find(|order| order.get("table_id").and_then(Value::as_str) == Some(table))
        {
            return Err(serde_json::json!({
                "status": 409,
                "code": "table_occupied",
                "message": "That table already has an open order.",
                "order_id": open.get("id").cloned().unwrap_or(Value::Null),
            })
            .to_string());
        }
    }
    let mut order = json!({
        "id": id,
        "store_id": body.get("store_id").and_then(Value::as_str).unwrap_or(store_id),
        "number": next_number(db, store_id)?,
        "service_type": body.get("service_type").and_then(Value::as_str).unwrap_or("TAKEAWAY"),
        "display_tag": body.get("display_tag").cloned().unwrap_or(Value::Null),
        "status": "OPEN",
        "table_id": table_id,
        "table_label": table_label(db, table_id.as_str()),
        "covers": body.get("covers").and_then(Value::as_i64).unwrap_or(0),
        "name": body.get("name").cloned().unwrap_or(Value::Null),
        "note": body.get("note").cloned().unwrap_or(Value::Null),
        "customer_id": Value::Null,
        "opened_by_id": user_id,
        "opened_by_name": user_name,
        "revision": 1,
        "bill_requested_at": Value::Null,
        "opened_at": now,
        "closed_at": Value::Null,
        "updated_at": now,
        "delivery_phone": body.get("delivery_phone").cloned().unwrap_or(Value::Null),
        "delivery_address": body.get("delivery_address").cloned().unwrap_or(Value::Null),
        "items": [],
        "open_cents": 0,
    });
    if let Some(items) = body.get("items").and_then(Value::as_array) {
        let wrapped = json!({ "items": items });
        add_items_only(db, &mut order, &wrapped)?;
    }
    remember(db, &order)?;
    queue(db, &order, user_id)?;
    Ok(order)
}

fn add_items(db: &Db, order: &mut Value, body: &Value) -> Result<(), String> {
    add_items_only(db, order, body)
}

fn add_items_only(db: &Db, order: &mut Value, body: &Value) -> Result<(), String> {
    let Some(items) = body.get("items").and_then(Value::as_array) else {
        return Ok(());
    };
    let mut current = order
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    for item in items {
        let id = item.get("id").and_then(Value::as_str).unwrap_or("");
        if id.is_empty() || current.iter().any(|row| row.get("id").and_then(Value::as_str) == Some(id)) {
            continue;
        }
        let product_id = item.get("product_id").and_then(Value::as_str).unwrap_or("");
        current.push(json!({
            "id": id,
            "product_id": product_id,
            "product_name": product_name(db, product_id),
            "quantity": item.get("quantity").and_then(Value::as_i64).unwrap_or(1),
            "unit_price_cents": item.get("unit_price_cents").and_then(Value::as_i64).unwrap_or(0),
            "modifiers": item.get("modifiers").cloned().unwrap_or_else(|| json!([])),
            "components": item.get("components").cloned().unwrap_or_else(|| json!([])),
            "seat": item.get("seat").cloned().unwrap_or(Value::Null),
            "note": item.get("note").cloned().unwrap_or(Value::Null),
            "sent_at": Value::Null,
            "voided_at": Value::Null,
            "void_reason": Value::Null,
            "paid_sale_id": Value::Null,
            "kitchen_status": Value::Null,
            "skip_recipe": stamped_skip_recipe(db, product_id, item.get("skip_recipe")),
            "price_option_id": item.get("price_option_id").cloned().unwrap_or(Value::Null),
        }));
    }
    order["items"] = Value::Array(current);
    order["open_cents"] = json!(open_cents(order));
    Ok(())
}

fn set_quantity(order: &mut Value, item_id: &str, body: &Value) -> Result<(), String> {
    let quantity = body.get("quantity").and_then(Value::as_i64).unwrap_or(1).clamp(1, 1000);
    if let Some(items) = order.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if item.get("id").and_then(Value::as_str) == Some(item_id) {
                item["quantity"] = json!(quantity);
            }
        }
    }
    order["open_cents"] = json!(open_cents(order));
    Ok(())
}

fn mark_sent(order: &mut Value) {
    let now = chrono_now();
    if let Some(items) = order.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if item.get("voided_at").map(Value::is_null).unwrap_or(true)
                && item.get("sent_at").map(Value::is_null).unwrap_or(true)
            {
                item["sent_at"] = json!(now);
                item["kitchen_status"] = json!("QUEUED");
            }
        }
    }
}

fn patch_order(order: &mut Value, body: &Value) {
    for key in ["covers", "name", "note", "delivery_phone", "delivery_address", "service_type", "table_id"] {
        if let Some(value) = body.get(key) {
            order[key] = value.clone();
        }
    }
}

fn void_order(order: &mut Value, body: &Value) {
    let now = chrono_now();
    let reason = body.get("reason").and_then(Value::as_str).unwrap_or("Voided offline");
    if let Some(items) = order.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if item.get("paid_sale_id").map(Value::is_null).unwrap_or(true) {
                item["voided_at"] = json!(now);
                item["void_reason"] = json!(reason);
            }
        }
    }
    order["status"] = json!("VOID");
    order["closed_at"] = json!(now);
    order["open_cents"] = json!(0);
}

fn void_item(order: &mut Value, item_id: &str, body: &Value) {
    let now = chrono_now();
    let reason = body.get("reason").and_then(Value::as_str).unwrap_or("Voided offline");
    if let Some(items) = order.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if item.get("id").and_then(Value::as_str) == Some(item_id) {
                item["voided_at"] = json!(now);
                item["void_reason"] = json!(reason);
            }
        }
    }
    order["open_cents"] = json!(open_cents(order));
}

fn merge(db: &Db, order: &mut Value, body: &Value) -> Result<(), String> {
    let Some(into_id) = body.get("into_order_id").and_then(Value::as_str) else {
        return Err("Choose the order to merge into.".into());
    };
    let mut target = get(db, into_id)?.ok_or_else(|| "The other order is not saved on the register.".to_string())?;
    let moving = order.get("items").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut items = target.get("items").and_then(Value::as_array).cloned().unwrap_or_default();
    items.extend(moving);
    target["items"] = Value::Array(items);
    target["open_cents"] = json!(open_cents(&target));
    bump(&mut target);
    remember(db, &target)?;
    order["status"] = json!("MERGED");
    order["items"] = json!([]);
    order["open_cents"] = json!(0);
    Ok(())
}

fn bump(order: &mut Value) {
    let revision = order.get("revision").and_then(Value::as_i64).unwrap_or(1) + 1;
    order["revision"] = json!(revision);
    order["updated_at"] = json!(chrono_now());
    order["open_cents"] = json!(open_cents(order));
}

fn open_cents(order: &Value) -> i64 {
    order
        .get("items")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter(|item| item.get("voided_at").map(Value::is_null).unwrap_or(true))
                .filter(|item| item.get("paid_sale_id").map(Value::is_null).unwrap_or(true))
                .map(|item| {
                    item.get("quantity").and_then(Value::as_i64).unwrap_or(0)
                        * item.get("unit_price_cents").and_then(Value::as_i64).unwrap_or(0)
                })
                .sum()
        })
        .unwrap_or(0)
}

fn next_number(db: &Db, store_id: &str) -> Result<i64, String> {
    let orders = list_open(db, store_id)?;
    Ok(orders
        .iter()
        .filter_map(|order| order.get("number").and_then(Value::as_i64))
        .max()
        .unwrap_or(0)
        + 1)
}

fn product_name(db: &Db, product_id: &str) -> String {
    db.read(|conn| {
        conn.query_row(
            "SELECT name FROM products WHERE id = ?1",
            params![product_id],
            |row| row.get::<_, String>(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })
    .ok()
    .flatten()
    .unwrap_or_else(|| "Item".to_string())
}

fn table_label(db: &Db, table_id: Option<&str>) -> Value {
    let Some(table_id) = table_id else {
        return Value::Null;
    };
    if let Some(label) = crate::floor_local::label_for(db, table_id) {
        return json!(label);
    }
    let payloads = db.config_payloads("floor").unwrap_or_default();
    for text in payloads {
        let Ok(value) = serde_json::from_str::<Value>(&text) else {
            continue;
        };
        if value.get("id").and_then(Value::as_str) == Some(table_id) {
            if let Some(label) = value.get("label").and_then(Value::as_str) {
                return json!(label);
            }
        }
    }
    Value::Null
}

/// Rebuild a queued open order from the local tab so a retry sends the priced option and recipe flag.
pub fn refresh_queued(db: &Db, batch_id: &str) -> Result<(), String> {
    let order_id: Option<String> = db.read(|conn| {
        conn.query_row(
            "SELECT json_extract(payload, '$.id') FROM sync_queue
             WHERE batch_id = ?1 AND entity_type = 'open_order' LIMIT 1",
            params![batch_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })?;
    let Some(order_id) = order_id.filter(|id| !id.is_empty()) else {
        return Ok(());
    };
    if get(db, &order_id)?.is_none() {
        restore_queued_order(db, batch_id)?;
    }
    let Some(order) = get(db, &order_id)? else {
        return fill_queued_item_fields(db, batch_id);
    };
    let user_id = order
        .get("opened_by_id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let payload = queued_payload(db, &order, &user_id);
    let encoded = serde_json::to_string(&payload).map_err(|err| err.to_string())?;
    db.read(|conn| {
        conn.execute(
            "UPDATE sync_queue SET payload = ?2 WHERE batch_id = ?1 AND entity_type = 'open_order'",
            params![batch_id, encoded],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

fn restore_queued_order(db: &Db, batch_id: &str) -> Result<(), String> {
    let raw: Option<String> = db.read(|conn| {
        conn.query_row(
            "SELECT payload FROM sync_queue WHERE batch_id = ?1 AND entity_type = 'open_order' LIMIT 1",
            params![batch_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })?;
    let Some(raw) = raw else {
        return Ok(());
    };
    let mut payload: Value = serde_json::from_str(&raw).map_err(|err| err.to_string())?;
    if payload.get("id").and_then(Value::as_str).unwrap_or("").is_empty() {
        return Ok(());
    }
    if payload.get("status").is_none() {
        payload["status"] = json!("OPEN");
    }
    remember(db, &payload)
}

fn fill_queued_item_fields(db: &Db, batch_id: &str) -> Result<(), String> {
    let raw: Option<String> = db.read(|conn| {
        conn.query_row(
            "SELECT payload FROM sync_queue WHERE batch_id = ?1 AND entity_type = 'open_order' LIMIT 1",
            params![batch_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })?;
    let Some(raw) = raw else {
        return Ok(());
    };
    let mut payload: Value = serde_json::from_str(&raw).map_err(|err| err.to_string())?;
    if let Some(items) = payload.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if item.get("price_option_id").is_none() {
                item["price_option_id"] = Value::Null;
            }
            let product_id = item.get("product_id").and_then(Value::as_str).unwrap_or("");
            item["skip_recipe"] = stamped_skip_recipe(db, product_id, item.get("skip_recipe"));
        }
    }
    let encoded = serde_json::to_string(&payload).map_err(|err| err.to_string())?;
    db.read(|conn| {
        conn.execute(
            "UPDATE sync_queue SET payload = ?2 WHERE batch_id = ?1 AND entity_type = 'open_order'",
            params![batch_id, encoded],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

fn product_sell_without_recipe(db: &Db, product_id: &str) -> Option<bool> {
    if product_id.is_empty() {
        return None;
    }
    db.read(|conn| {
        conn.query_row(
            "SELECT sell_without_recipe FROM products WHERE id = ?1",
            params![product_id],
            |row| row.get::<_, i64>(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })
    .ok()
    .flatten()
    .map(|flag| flag != 0)
}

/// Open-order lines follow the saved menu item. A missing flag is not treated as recipe consumption.
fn stamped_skip_recipe(db: &Db, product_id: &str, existing: Option<&Value>) -> Value {
    if let Some(skip) = product_sell_without_recipe(db, product_id) {
        return json!(skip);
    }
    existing.cloned().unwrap_or(json!(false))
}

fn queued_payload(db: &Db, order: &Value, user_id: &str) -> Value {
    let id = order.get("id").and_then(Value::as_str).unwrap_or("");
    let items = order
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .map(|item| {
            let product_id = item.get("product_id").and_then(Value::as_str).unwrap_or("");
            json!({
                "id": item.get("id"),
                "product_id": item.get("product_id"),
                "quantity": item.get("quantity"),
                "unit_price_cents": item.get("unit_price_cents"),
                "modifiers": item.get("modifiers").cloned().unwrap_or_else(|| json!([])),
                "seat": item.get("seat"),
                "note": item.get("note"),
                "sent_at": item.get("sent_at"),
                "voided_at": item.get("voided_at"),
                "void_reason": item.get("void_reason"),
                "price_option_id": item.get("price_option_id").cloned().unwrap_or(Value::Null),
                "skip_recipe": stamped_skip_recipe(db, product_id, item.get("skip_recipe")),
            })
        })
        .collect::<Vec<_>>();
    json!({
        "id": id,
        "store_id": order.get("store_id"),
        "service_type": order.get("service_type"),
        "table_id": order.get("table_id"),
        "covers": order.get("covers"),
        "name": order.get("name"),
        "note": order.get("note"),
        "delivery_phone": order.get("delivery_phone"),
        "delivery_address": order.get("delivery_address"),
        "display_tag": order.get("display_tag"),
        "opened_by_id": order.get("opened_by_id").and_then(Value::as_str).unwrap_or(user_id),
        "opened_at": order.get("opened_at"),
        "items": items,
    })
}

fn queue(db: &Db, order: &Value, user_id: &str) -> Result<(), String> {
    let id = order.get("id").and_then(Value::as_str).unwrap_or("");
    let now = chrono_now();
    let payload = queued_payload(db, order, user_id);
    let key = format!("open_order-{id}-{}", order.get("revision").and_then(Value::as_i64).unwrap_or(1));
    db.transaction(|tx| {
        match insert_events(
            tx,
            &key,
            &[QueuedEvent {
                id: key.clone(),
                idempotency_key: key.clone(),
                entity_type: "open_order".into(),
                operation: "upsert".into(),
                payload,
                occurred_at: now,
            }],
        ) {
            Ok(()) => Ok(()),
            Err(err) if err.to_lowercase().contains("unique") => Ok(()),
            Err(err) => Err(err),
        }
    })
}

pub fn paint_floor(db: &Db, store_id: &str, floor: &mut Value) -> Result<(), String> {
    let open = list_open(db, store_id)?;
    let Some(areas) = floor.get_mut("areas").and_then(Value::as_array_mut) else {
        return Ok(());
    };
    for area in areas {
        let Some(tables) = area.get_mut("tables").and_then(Value::as_array_mut) else {
            continue;
        };
        for table in tables {
            let table_id = table.get("id").and_then(Value::as_str).unwrap_or("").to_string();
            let order = open
                .iter()
                .find(|row| row.get("table_id").and_then(Value::as_str) == Some(table_id.as_str()));
            let cached_order = table.get("order_id").and_then(Value::as_str).map(str::to_string);
            let closed_locally = match cached_order.as_deref() {
                Some(id) => get(db, id)?.is_some_and(|row| row.get("status").and_then(Value::as_str) != Some("OPEN")),
                None => false,
            };
            if let Some(object) = table.as_object_mut() {
                if let Some(order) = order {
                    object.insert("status".into(), json!("seated"));
                    object.insert("order_id".into(), order.get("id").cloned().unwrap_or(Value::Null));
                    object.insert("order_number".into(), order.get("number").cloned().unwrap_or(Value::Null));
                    object.insert("covers".into(), order.get("covers").cloned().unwrap_or(json!(0)));
                    object.insert("seated_at".into(), order.get("opened_at").cloned().unwrap_or(Value::Null));
                    object.insert("open_cents".into(), json!(open_cents(order)));
                } else if closed_locally {
                    object.insert("status".into(), json!("free"));
                    object.insert("order_id".into(), Value::Null);
                    object.insert("order_number".into(), Value::Null);
                    object.insert("open_cents".into(), json!(0));
                } else if object.get("open_cents").and_then(Value::as_i64).is_none() {
                    object.insert("open_cents".into(), json!(0));
                }
                let status = object.get("status").and_then(Value::as_str).unwrap_or("free").to_ascii_lowercase();
                let status = match status.as_str() {
                    "free" | "available" => "free",
                    "bill" => "bill",
                    "ordered" => "ordered",
                    "seated" | "occupied" => "seated",
                    _ => "free",
                };
                object.insert("status".into(), json!(status));
            }
        }
    }
    Ok(())
}

#[allow(dead_code)]
pub fn floor_from_register(db: &Db, store_id: &str) -> Result<Value, String> {
    let payloads = db.config_payloads("floor")?;
    let mut areas = Vec::new();
    let mut tables = Vec::new();
    for text in payloads {
        let Ok(value) = serde_json::from_str::<Value>(&text) else {
            continue;
        };
        let row_store = value.get("store_id").and_then(Value::as_str).unwrap_or("");
        if !store_id.is_empty() && !row_store.is_empty() && row_store != store_id {
            continue;
        }
        match value.get("kind").and_then(Value::as_str).unwrap_or("") {
            "area" => areas.push(value),
            "table" => tables.push(value),
            _ => {}
        }
    }
    let open = list_open(db, store_id)?;
    let mut assembled = Vec::new();
    for area in areas {
        if !area.get("is_active").and_then(Value::as_bool).unwrap_or(true) {
            continue;
        }
        let area_id = area.get("id").and_then(Value::as_str).unwrap_or("").to_string();
        let mut rows = Vec::new();
        for table in &tables {
            if table.get("area_id").and_then(Value::as_str) != Some(area_id.as_str()) {
                continue;
            }
            if !table.get("is_active").and_then(Value::as_bool).unwrap_or(true) {
                continue;
            }
            let table_id = table.get("id").and_then(Value::as_str).unwrap_or("");
            let order = open.iter().find(|row| row.get("table_id").and_then(Value::as_str) == Some(table_id));
            rows.push(json!({
                "id": table_id,
                "area_id": area_id,
                "label": table.get("label").cloned().unwrap_or(json!("")),
                "seats": table.get("seats").cloned().unwrap_or(json!(0)),
                "shape": table.get("shape").cloned().unwrap_or(json!("square")),
                "x": table.get("x").cloned().unwrap_or(json!(0)),
                "y": table.get("y").cloned().unwrap_or(json!(0)),
                "w": table.get("w").cloned().unwrap_or(json!(1)),
                "h": table.get("h").cloned().unwrap_or(json!(1)),
                "is_active": true,
                "status": if order.is_some() { "seated" } else { "free" },
                "order_id": order.and_then(|row| row.get("id").cloned()),
                "order_number": order.and_then(|row| row.get("number").cloned()),
                "covers": order.and_then(|row| row.get("covers").cloned()).unwrap_or(json!(0)),
                "seated_at": order.and_then(|row| row.get("opened_at").cloned()),
                "open_cents": order.map(open_cents).unwrap_or(0),
            }));
        }
        assembled.push(json!({
            "id": area_id,
            "name": area.get("name").cloned().unwrap_or(json!("")),
            "tables": rows,
        }));
    }
    Ok(json!({ "store_id": store_id, "areas": assembled }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Db;

    #[test]
    fn opens_a_tab_without_the_server() {
        let path = std::env::temp_dir().join(format!("orders-local-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        let order = create(
            &db,
            "store-1",
            "user-1",
            "Aftab",
            &json!({"id": "11111111-1111-4111-8111-111111111111", "service_type": "TAKEAWAY", "store_id": "store-1"}),
        )
        .unwrap();
        assert_eq!(order["status"], "OPEN");
        assert_eq!(list_open(&db, "store-1").unwrap().len(), 1);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn queued_open_order_keeps_the_priced_option_and_recipe_flag() {
        let path = std::env::temp_dir().join(format!("orders-queue-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        let order = json!({
            "id": "order-1",
            "store_id": "store-1",
            "service_type": "TAKEAWAY",
            "revision": 2,
            "items": [{
                "id": "line-1",
                "product_id": "prod-1",
                "quantity": 1,
                "unit_price_cents": 900,
                "price_option_id": "option-half",
                "skip_recipe": true
            }]
        });
        queue(&db, &order, "user-1").unwrap();
        let payload: String = db
            .read(|conn| {
                conn.query_row(
                    "SELECT payload FROM sync_queue WHERE entity_type = 'open_order'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert!(payload.contains("option-half"));
        assert!(payload.contains("\"skip_recipe\":true"));
        let key: String = db
            .read(|conn| {
                conn.query_row(
                    "SELECT idempotency_key FROM sync_queue WHERE entity_type = 'open_order'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(key, "open_order-order-1-2");
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn a_missing_local_order_still_sends_the_priced_fields() {
        let path = std::env::temp_dir().join(format!("orders-fill-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.enqueue(
            "batch-missing",
            &[crate::db::QueuedEvent {
                id: "evt-missing".into(),
                idempotency_key: "open_order-missing-1".into(),
                entity_type: "open_order".into(),
                operation: "upsert".into(),
                occurred_at: "2026-12-26T12:00:00Z".into(),
                payload: json!({
                    "id": "missing-order",
                    "items": [{"id": "line-1", "product_id": "prod-1", "quantity": 1, "unit_price_cents": 900}]
                }),
            }],
        )
        .unwrap();
        refresh_queued(&db, "batch-missing").unwrap();
        assert!(get(&db, "missing-order").unwrap().is_some());
        let payload: String = db
            .read(|conn| {
                conn.query_row(
                    "SELECT payload FROM sync_queue WHERE batch_id = 'batch-missing'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert!(payload.contains("\"price_option_id\":null"));
        assert!(payload.contains("\"skip_recipe\":false"));
        let count: i64 = db
            .read(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE batch_id = 'batch-missing'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(count, 1);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn a_queued_rebuild_stamps_skip_recipe_from_the_menu_item() {
        let path = std::env::temp_dir().join(format!("orders-skip-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.read(|conn| {
            conn.execute(
                "INSERT INTO products (id, store_id, sku, barcode, name, category, price_cents, currency, is_serialized, stock_quantity, sell_without_recipe)
                 VALUES ('prod-prepared', 'store-1', 'SKU-P', 'BAR-P', 'Alo Paratha', 'Food', 300, 'AED', 0, 0, 1)",
                [],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        db.enqueue(
            "batch-prepared",
            &[crate::db::QueuedEvent {
                id: "evt-prepared".into(),
                idempotency_key: "open_order-prepared-1".into(),
                entity_type: "open_order".into(),
                operation: "upsert".into(),
                occurred_at: "2026-12-26T12:00:00Z".into(),
                payload: json!({
                    "id": "prepared-order",
                    "items": [{"id": "line-1", "product_id": "prod-prepared", "quantity": 1, "unit_price_cents": 300}]
                }),
            }],
        )
        .unwrap();
        refresh_queued(&db, "batch-prepared").unwrap();
        let payload: String = db
            .read(|conn| {
                conn.query_row(
                    "SELECT payload FROM sync_queue WHERE batch_id = 'batch-prepared'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert!(payload.contains("\"skip_recipe\":true"));
        let _ = std::fs::remove_file(path);
    }
}
