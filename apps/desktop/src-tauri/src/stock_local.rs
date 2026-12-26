//! Local stock ledger. Sales and simple adjustments change SQLite first; a worker pushes adjustments.

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};

use crate::api_cache::{chrono_now, new_id};
use crate::db::Db;
use crate::sync::DesktopConfig;

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS stock_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS product_stock (
            product_id TEXT PRIMARY KEY,
            name TEXT,
            on_hand REAL DEFAULT 0,
            low_stock_level REAL,
            unit TEXT,
            last_updated TEXT,
            sync_status TEXT DEFAULT 'synced'
        );
        ",
    )
    .map_err(|err| err.to_string())?;
    seed(conn)?;
    let stamped: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM stock_meta WHERE key = 'snapshot_at'",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);
    if stamped == 0 {
        conn.execute(
            "INSERT INTO stock_meta (key, value) VALUES ('snapshot_at', ?1)",
            params![chrono_now()],
        )
        .map_err(|err| err.to_string())?;
    }
    Ok(())
}

fn seed(conn: &Connection) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO product_stock (product_id, name, on_hand, low_stock_level, unit, last_updated, sync_status)
         SELECT id, name, stock_quantity, NULL,
                CASE WHEN sold_by_weight = 1 THEN 'g' ELSE 'u' END,
                datetime('now'), 'synced'
         FROM products",
        [],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn held(conn: &Connection, product_id: &str) -> bool {
    conn.query_row(
        "SELECT COUNT(*) FROM product_stock WHERE product_id = ?1 AND sync_status IN ('pending', 'local')",
        params![product_id],
        |row| row.get::<_, i64>(0),
    )
    .unwrap_or(0)
        > 0
}

fn restore_held(conn: &Connection, product_id: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE products
         SET stock_quantity = (
            SELECT CAST(ROUND(on_hand) AS INTEGER) FROM product_stock WHERE product_id = ?1
         )
         WHERE id = ?1",
        params![product_id],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

/// Catalogue rows refresh the ledger unless a local sale or adjustment is still waiting to sync.
pub fn remember_product(conn: &Connection, product_id: &str, name: &str, on_hand: i64, weighed: bool) -> Result<(), String> {
    if held(conn, product_id) {
        conn.execute(
            "UPDATE product_stock SET name = ?2 WHERE product_id = ?1",
            params![product_id, name],
        )
        .map_err(|err| err.to_string())?;
        return restore_held(conn, product_id);
    }
    conn.execute(
        "INSERT INTO product_stock (product_id, name, on_hand, unit, last_updated, sync_status)
         VALUES (?1, ?2, ?3, ?4, ?5, 'synced')
         ON CONFLICT(product_id) DO UPDATE SET
            name = excluded.name,
            on_hand = excluded.on_hand,
            unit = excluded.unit,
            last_updated = excluded.last_updated,
            sync_status = 'synced'",
        params![
            product_id,
            name,
            on_hand,
            if weighed { "g" } else { "u" },
            chrono_now()
        ],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

pub fn apply_sale(tx: &rusqlite::Transaction<'_>, product_id: &str, quantity: i64) -> Result<(), String> {
    if product_id.is_empty() || quantity <= 0 {
        return Ok(());
    }
    let row = tx
        .query_row(
            "SELECT name, stock_quantity, sold_by_weight, is_service FROM products WHERE id = ?1",
            params![product_id],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, i64>(2)? != 0,
                    row.get::<_, i64>(3)? != 0,
                ))
            },
        )
        .optional()
        .map_err(|err| err.to_string())?;
    let Some((name, on_hand, weighed, service)) = row else {
        return Ok(());
    };
    if service {
        return Ok(());
    }
    tx.execute(
        "INSERT INTO product_stock (product_id, name, on_hand, unit, last_updated, sync_status)
         VALUES (?1, ?2, ?3, ?4, ?5, 'local')
         ON CONFLICT(product_id) DO UPDATE SET
            name = excluded.name,
            on_hand = excluded.on_hand,
            unit = excluded.unit,
            last_updated = excluded.last_updated,
            sync_status = CASE WHEN product_stock.sync_status = 'pending' THEN 'pending' ELSE 'local' END",
        params![
            product_id,
            name,
            on_hand,
            if weighed { "g" } else { "u" },
            chrono_now()
        ],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

/// After queued sales reach the server, catalogue and ledger snapshots may refresh on-hand again.
pub fn release_settled_sales(db: &Db) -> Result<(), String> {
    db.read(|conn| {
        let pending: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'sale' AND status = 'pending'",
                [],
                |row| row.get(0),
            )
            .map_err(|err| err.to_string())?;
        if pending == 0 {
            conn.execute(
                "UPDATE product_stock SET sync_status = 'synced' WHERE sync_status = 'local'",
                [],
            )
            .map_err(|err| err.to_string())?;
        }
        Ok(())
    })
}

pub fn summary(db: &Db, store_id: &str, query: &str, status: &str, view: &str) -> Result<Value, String> {
    db.read(|conn| seed(conn))?;
    let products = db.list_products()?;
    let any_ingredient = products.iter().any(|item| item.is_ingredient);
    let any_recipe = products.iter().any(|item| item.has_recipe);
    let needle = query.trim().to_lowercase();
    let mut rows = Vec::new();
    let mut units = 0.0;
    let mut low = 0;
    let mut out = 0;
    for product in &products {
        if product.is_service || !product.is_active {
            continue;
        }
        if !store_id.is_empty() && !product.store_id.is_empty() && product.store_id != store_id {
            continue;
        }
        let menu = view == "menu";
        if menu && any_recipe && !product.has_recipe {
            continue;
        }
        if menu && !any_recipe && product.is_ingredient {
            continue;
        }
        if !menu && any_ingredient && product.has_recipe && !product.is_ingredient && !product.sell_without_recipe {
            continue;
        }
        if !needle.is_empty()
            && !format!("{} {} {}", product.name, product.sku, product.barcode)
                .to_lowercase()
                .contains(&needle)
        {
            continue;
        }
        let (on_hand, reorder) = figures(db, &product.id).unwrap_or((product.stock_quantity as f64, 5.0));
        let row_status = if on_hand <= 0.0 {
            "out"
        } else if on_hand <= reorder {
            "low"
        } else {
            "ok"
        };
        if !status.is_empty() && status != row_status {
            continue;
        }
        units += on_hand;
        if row_status == "low" {
            low += 1;
        }
        if row_status == "out" {
            out += 1;
        }
        rows.push(json!({
            "product_id": product.id,
            "sku": product.sku,
            "name": product.name,
            "brand": product.brand,
            "model_number": product.model_number,
            "is_serialized": product.is_serialized,
            "category": product.category,
            "category_id": null,
            "sub_category": null,
            "sub_category_id": null,
            "store_id": if product.store_id.is_empty() { store_id } else { product.store_id.as_str() },
            "store_code": null,
            "store_name": null,
            "store_count": 1,
            "quantity_on_hand": on_hand,
            "quantity_reserved": 0,
            "quantity_available": on_hand,
            "min_reorder_level": reorder,
            "max_stock_level": null,
            "aisle_shelf_location": null,
            "thumb_url": product.thumb_url,
            "status": row_status,
            "sold_by_weight": product.sold_by_weight,
            "lot_controlled": false,
        }));
    }
    Ok(json!({
        "consolidated": false,
        "store_id": store_id,
        "rows": rows,
        "units_on_hand": units,
        "low_count": low,
        "out_count": out,
        "view": view,
        "local": true,
    }))
}

pub fn remember_summary(db: &Db, summary: &Value) -> Result<(), String> {
    let Some(rows) = summary.get("rows").and_then(Value::as_array) else {
        return Ok(());
    };
    db.transaction(|tx| {
        for row in rows {
            let Some(product_id) = row.get("product_id").and_then(Value::as_str) else {
                continue;
            };
            if held(tx, product_id) {
                continue;
            }
            let on_hand = row.get("quantity_on_hand").and_then(Value::as_f64).unwrap_or(0.0);
            let name = row.get("name").and_then(Value::as_str).unwrap_or("");
            tx.execute(
                "INSERT INTO product_stock (product_id, name, on_hand, low_stock_level, unit, last_updated, sync_status)
                 VALUES (?1, ?2, ?3, ?4, 'u', ?5, 'synced')
                 ON CONFLICT(product_id) DO UPDATE SET
                    name = excluded.name, on_hand = excluded.on_hand, low_stock_level = excluded.low_stock_level,
                    last_updated = excluded.last_updated, sync_status = 'synced'",
                params![
                    product_id,
                    name,
                    on_hand,
                    row.get("min_reorder_level").and_then(Value::as_f64),
                    chrono_now()
                ],
            )
            .map_err(|err| err.to_string())?;
            tx.execute(
                "UPDATE products SET stock_quantity = ?2 WHERE id = ?1",
                params![product_id, on_hand.round() as i64],
            )
            .map_err(|err| err.to_string())?;
        }
        Ok(())
    })?;
    mark_snapshot(db)
}

pub fn adjust(db: &Db, body: &Value) -> Result<Value, String> {
    let product_id = body.get("product_id").and_then(Value::as_str).unwrap_or("");
    let adjustment_id = body
        .get("adjustment_id")
        .and_then(Value::as_str)
        .filter(|id| !id.is_empty())
        .map(str::to_string)
        .unwrap_or_else(new_id);
    let mode = body.get("mode").and_then(Value::as_str).unwrap_or("remove");
    let quantity = body.get("quantity").and_then(Value::as_f64).unwrap_or(0.0);
    if product_id.is_empty() || quantity <= 0.0 {
        return Err("Enter a product and a quantity.".into());
    }
    db.read(|conn| seed(conn))?;
    let current = on_hand(db, product_id).unwrap_or(0.0);
    let next = match mode {
        "add" => current + quantity,
        "set" => quantity,
        _ => (current - quantity).max(0.0),
    };
    let change = next - current;
    let now = chrono_now();
    let name = db
        .list_products()?
        .into_iter()
        .find(|product| product.id == product_id)
        .map(|product| product.name)
        .unwrap_or_default();
    db.transaction(|tx| {
        tx.execute(
            "INSERT INTO product_stock (product_id, name, on_hand, unit, last_updated, sync_status)
             VALUES (?1, ?2, ?3, 'u', ?4, 'pending')
             ON CONFLICT(product_id) DO UPDATE SET
                on_hand = excluded.on_hand, last_updated = excluded.last_updated, sync_status = 'pending'",
            params![product_id, name, next, now],
        )
        .map_err(|err| err.to_string())?;
        tx.execute(
            "UPDATE products SET stock_quantity = ?2 WHERE id = ?1",
            params![product_id, next.round() as i64],
        )
        .map_err(|err| err.to_string())?;
        let mut payload = body.clone();
        if let Some(object) = payload.as_object_mut() {
            object.insert("adjustment_id".into(), json!(adjustment_id));
        }
        let encoded = serde_json::to_string(&payload).map_err(|err| err.to_string())?;
        tx.execute(
            "INSERT INTO sync_queue (id, batch_id, idempotency_key, entity_type, operation, payload, occurred_at, status, attempts, created_at)
             VALUES (?1, ?1, ?2, 'stock_adjustment', 'create', ?3, ?4, 'pending', 0, ?4)",
            params![adjustment_id, format!("stock:{adjustment_id}"), encoded, now],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })?;
    Ok(json!({
        "adjustment_id": adjustment_id,
        "duplicate": false,
        "quantity_change": change,
        "row": {
            "product_id": product_id,
            "quantity_on_hand": next,
            "quantity_available": next,
            "quantity_reserved": 0,
        },
        "movements": [],
    }))
}

pub fn flush_with(
    db: &Db,
    config: &DesktopConfig,
    user_token: Option<&str>,
    force: bool,
) -> Result<(), String> {
    db.promote_exhausted()?;
    let rows = pending(db, force)?;
    if rows.is_empty() {
        return Ok(());
    }
    let Some(token) = user_token.filter(|value| !value.is_empty()) else {
        let signed_in = db.load_register_session()?.is_some();
        let message = if signed_in {
            "This register is signed in, but the online token is missing. Unlock again to sync this stock change."
        } else {
            "Unlock the register to sync this stock change."
        };
        for (id, _) in &rows {
            note_attempt(db, id, message)?;
        }
        return Ok(());
    };
    let client = reqwest::blocking::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(2))
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|err| err.to_string())?;
    for (id, payload) in rows {
        // Add and remove stay a quantity delta. A later sale would make an absolute on-hand wrong.
        let response = client
            .post(format!("{}/api/v1/inventory/adjust", config.api_base_url))
            .headers(config.session_headers(Some(token)))
            .json(&payload)
            .send();
        match response {
            Ok(response) if response.status().is_success() => {
                let body: Value = response.json().unwrap_or(Value::Null);
                mark(db, &id, "synced", None)?;
                if let Some(product_id) = payload.get("product_id").and_then(Value::as_str) {
                    let server_qty = body
                        .pointer("/row/quantity_on_hand")
                        .and_then(Value::as_f64);
                    finish_product(db, product_id, server_qty)?;
                }
            }
            Ok(response) if response.status().as_u16() == 401 => {
                note_attempt(
                    db,
                    &id,
                    "The online sign-in expired. The stock change will sync after the next unlock.",
                )?;
                return Ok(());
            }
            Ok(response) if response.status().is_client_error() => {
                let status = response.status().as_u16();
                let detail = response.text().unwrap_or_default();
                let message = refusal_message(status, &detail, &id);
                // 409 stays a conflict. Other client refusals stop auto-retry.
                let stopped = if status == 409 { "conflict" } else { "needs_attention" };
                mark(db, &id, stopped, Some(&message))?;
            }
            Ok(response) => {
                let status = response.status().as_u16();
                let detail = response.text().unwrap_or_default();
                eprintln!(
                    "stock adjustment {id} returned {status}. payload={} response={detail}",
                    payload
                );
                let message = refusal_message(status, &detail, &id);
                note_attempt(db, &id, &message)?;
            }
            Err(_) => {
                note_attempt(db, &id, "The stock adjustment could not reach the server.")?;
                return Ok(());
            }
        }
    }
    Ok(())
}

fn refusal_message(status: u16, detail: &str, adjustment_id: &str) -> String {
    let message = crate::sync::readable_api_error(status, detail, "The server refused the stock adjustment.");
    if message.contains("Reference:") {
        message
    } else {
        format!("{message} Reference: {adjustment_id}")
    }
}

pub fn pull(db: &Db, config: &DesktopConfig, user_token: Option<&str>) -> Result<(), String> {
    let client = reqwest::blocking::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(2))
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|err| err.to_string())?;
    let request = client
        .get(format!(
            "{}/api/v1/inventory/stock?store_id={}&view=stock",
            config.api_base_url, config.store_id
        ))
        .headers(config.session_headers(user_token));
    let response = request.send().map_err(|err| err.to_string())?;
    if !response.status().is_success() {
        return Ok(());
    }
    let summary: Value = response.json().map_err(|err| err.to_string())?;
    remember_summary(db, &summary)?;
    mark_snapshot(db)
}

fn mark_snapshot(db: &Db) -> Result<(), String> {
    db.read(|conn| {
        conn.execute(
            "INSERT INTO stock_meta (key, value) VALUES ('snapshot_at', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![chrono_now()],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

/// Local figures stay usable offline. They are stale only after a day without a server snapshot.
pub fn freshness(db: &Db) -> Result<Value, String> {
    db.read(|conn| {
        let snapshot: Option<String> = conn
            .query_row(
                "SELECT value FROM stock_meta WHERE key = 'snapshot_at'",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())?;
        let stale = match snapshot.as_deref().and_then(parse_stamp) {
            Some(stamp) => chrono_seconds().saturating_sub(stamp) > 24 * 60 * 60,
            None => false,
        };
        Ok(json!({ "snapshot_at": snapshot, "stale": stale }))
    })
}

fn chrono_seconds() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_secs())
        .unwrap_or(0)
}

fn parse_stamp(value: &str) -> Option<u64> {
    // chrono_now writes YYYY-MM-DDTHH:MM:SSZ. Compare whole seconds since epoch.
    let digits: String = value.chars().filter(|ch| ch.is_ascii_digit()).collect();
    if digits.len() < 14 {
        return None;
    }
    let year: i64 = digits[0..4].parse().ok()?;
    let month: i64 = digits[4..6].parse().ok()?;
    let day: i64 = digits[6..8].parse().ok()?;
    let hour: i64 = digits[8..10].parse().ok()?;
    let minute: i64 = digits[10..12].parse().ok()?;
    let second: i64 = digits[12..14].parse().ok()?;
    let days = days_from_civil(year, month, day);
    Some((days * 86_400 + hour * 3600 + minute * 60 + second) as u64)
}

fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = (year - era * 400) as u64;
    let mp = if month > 2 { month - 3 } else { month + 9 } as u64;
    let doy = (153 * mp + 2) / 5 + day as u64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe as i64 - 719_468
}

fn on_hand(db: &Db, product_id: &str) -> Result<f64, String> {
    figures(db, product_id).map(|(quantity, _)| quantity)
}

fn figures(db: &Db, product_id: &str) -> Result<(f64, f64), String> {
    db.read(|conn| {
        conn.query_row(
            "SELECT on_hand, COALESCE(low_stock_level, 5) FROM product_stock WHERE product_id = ?1",
            params![product_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(|err| err.to_string())
        .map(|value| value.unwrap_or((0.0, 5.0)))
    })
}

fn pending(db: &Db, force: bool) -> Result<Vec<(String, Value)>, String> {
    db.read(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT id, payload, attempts, last_attempt_at FROM sync_queue
                 WHERE entity_type = 'stock_adjustment' AND status IN ('pending', 'failed')
                 ORDER BY rowid",
            )
            .map_err(|err| err.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                let payload: String = row.get(1)?;
                Ok((
                    row.get::<_, String>(0)?,
                    serde_json::from_str(&payload).unwrap_or(Value::Null),
                    row.get::<_, i64>(2)?,
                    row.get::<_, Option<String>>(3)?,
                ))
            })
            .map_err(|err| err.to_string())?;
        let now = crate::sync_retry::now_secs();
        let mut ready = Vec::new();
        for row in rows {
            let (id, payload, attempts, last_attempt_at) = row.map_err(|err| err.to_string())?;
            if crate::sync_retry::due(attempts, last_attempt_at.as_deref(), &id, now, force) {
                ready.push((id, payload));
            }
        }
        Ok(ready)
    })
}

fn mark(db: &Db, id: &str, status: &str, error: Option<&str>) -> Result<(), String> {
    db.read(|conn| {
        conn.execute(
            "UPDATE sync_queue SET status = ?2, last_error = ?3, last_attempt_at = ?4, attempts = attempts + 1 WHERE id = ?1",
            params![id, status, error, chrono_now()],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

fn note_attempt(db: &Db, id: &str, error: &str) -> Result<(), String> {
    db.read(|conn| {
        conn.execute(
            "UPDATE sync_queue SET last_error = ?2, last_attempt_at = ?3, attempts = attempts + 1 WHERE id = ?1",
            params![id, error, chrono_now()],
        )
        .map_err(|err| err.to_string())?;
        conn.execute(
            "UPDATE sync_queue SET status = 'needs_attention'
             WHERE id = ?1 AND status = 'pending' AND attempts >= ?2",
            params![id, crate::sync_retry::ATTENTION_AFTER],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

fn sale_still_waiting(conn: &Connection) -> bool {
    conn.query_row(
        "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'sale' AND status = 'pending'",
        [],
        |row| row.get::<_, i64>(0),
    )
    .unwrap_or(0)
        > 0
}

fn finish_product(db: &Db, product_id: &str, server_qty: Option<f64>) -> Result<(), String> {
    db.transaction(|tx| {
        // A sale saved after this adjustment is already in the local figure. The server
        // quantity from the adjustment does not include that sale until the sale syncs.
        let keep_local = sale_still_waiting(tx)
            || tx
                .query_row(
                    "SELECT sync_status FROM product_stock WHERE product_id = ?1",
                    params![product_id],
                    |row| row.get::<_, String>(0),
                )
                .optional()
                .map_err(|err| err.to_string())?
                .as_deref()
                == Some("local");
        if keep_local {
            tx.execute(
                "UPDATE product_stock SET sync_status = 'local', last_updated = ?2 WHERE product_id = ?1",
                params![product_id, chrono_now()],
            )
            .map_err(|err| err.to_string())?;
            return Ok(());
        }
        if let Some(quantity) = server_qty {
            tx.execute(
                "UPDATE product_stock SET on_hand = ?2, sync_status = 'synced', last_updated = ?3 WHERE product_id = ?1",
                params![product_id, quantity, chrono_now()],
            )
            .map_err(|err| err.to_string())?;
            tx.execute(
                "UPDATE products SET stock_quantity = ?2 WHERE id = ?1",
                params![product_id, quantity.round() as i64],
            )
            .map_err(|err| err.to_string())?;
        } else {
            tx.execute(
                "UPDATE product_stock SET sync_status = 'synced' WHERE product_id = ?1",
                params![product_id],
            )
            .map_err(|err| err.to_string())?;
        }
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Db;

    #[test]
    fn a_sale_and_an_adjustment_change_local_on_hand() {
        let path = std::env::temp_dir().join(format!("stock-local-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.read(|conn| {
            conn.execute(
                "INSERT INTO products (id, store_id, sku, barcode, name, category, price_cents, currency, is_serialized, stock_quantity)
                 VALUES ('p1', 'store-1', 'RICE', '111', 'Basmati rice', 'Dry', 100, 'AED', 0, 10)",
                [],
            )
            .map_err(|err| err.to_string())
        })
        .unwrap();
        db.transaction(|tx| {
            tx.execute(
                "UPDATE products SET stock_quantity = 7 WHERE id = 'p1'",
                [],
            )
            .map_err(|err| err.to_string())?;
            apply_sale(tx, "p1", 3)
        })
        .unwrap();
        let after_sale = summary(&db, "store-1", "", "", "stock").unwrap();
        assert_eq!(after_sale["rows"][0]["quantity_on_hand"], 7.0);
        adjust(
            &db,
            &json!({"adjustment_id": "adj-1", "product_id": "p1", "store_id": "store-1", "mode": "add", "quantity": 2, "reason_code": "found", "note": "Found two bags on the shelf."}),
        )
        .unwrap();
        let after_adjust = summary(&db, "store-1", "rice", "", "stock").unwrap();
        assert_eq!(after_adjust["rows"][0]["quantity_on_hand"], 9.0);
        let fresh = freshness(&db).unwrap();
        assert_eq!(fresh["stale"], false);
        let pending: i64 = db
            .read(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'stock_adjustment' AND status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(pending, 1);
        let payload: String = db
            .read(|conn| {
                conn.query_row(
                    "SELECT payload FROM sync_queue WHERE entity_type = 'stock_adjustment'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert!(payload.contains("\"mode\":\"add\""));
        assert!(payload.contains("\"quantity\":2"));
        assert!(payload.contains("\"adjustment_id\":\"adj-1\""));
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn a_signed_in_stock_flush_sends_the_stored_token() {
        use std::io::Write;
        use std::net::TcpListener;
        use std::sync::{Arc, Mutex};

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let seen = Arc::new(Mutex::new(Vec::<String>::new()));
        let captured = seen.clone();
        let server = std::thread::spawn(move || {
            let Ok((mut stream, _)) = listener.accept() else {
                return;
            };
            let mut buf = Vec::new();
            let mut chunk = [0u8; 1024];
            stream.set_read_timeout(Some(std::time::Duration::from_secs(2))).ok();
            loop {
                match std::io::Read::read(&mut stream, &mut chunk) {
                    Ok(0) => break,
                    Ok(n) => {
                        buf.extend_from_slice(&chunk[..n]);
                        if buf.windows(4).any(|window| window == b"\r\n\r\n") {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
            captured.lock().unwrap().push(String::from_utf8_lossy(&buf).into_owned());
            let body = r#"{"row":{"quantity_on_hand":12}}"#;
            let response = format!(
                "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = stream.write_all(response.as_bytes());
        });
        let path = std::env::temp_dir().join(format!("stock-auth-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.read(|conn| {
            conn.execute(
                "INSERT INTO products (id, store_id, sku, barcode, name, category, price_cents, currency, is_serialized, stock_quantity)
                 VALUES ('p1', 'store-1', 'RICE', '111', 'Basmati rice', 'Dry', 100, 'AED', 0, 10)",
                [],
            )
            .map_err(|err| err.to_string())
        })
        .unwrap();
        db.save_register_session(
            &crate::auth::CashierProfile {
                id: "user-1".into(),
                username: "cashier".into(),
                full_name: "Cashier".into(),
                store_id: Some("store-1".into()),
                role_name: "Cashier".into(),
                permissions: vec!["pos:access".into(), "inventory:adjust_stock".into()],
                max_discount_bps: None,
                addon_modules: Vec::new(),
                addon_synced_at: 0,
                avatar_url: None,
            },
            "online",
            crate::auth::now_secs(),
            Some("tok-live"),
        )
        .unwrap();
        adjust(
            &db,
            &json!({"adjustment_id": "adj-auth", "product_id": "p1", "store_id": "store-1", "mode": "add", "quantity": 2, "reason_code": "found", "note": "Found two bags on the shelf."}),
        )
        .unwrap();
        let prepared = crate::sync_auth::prepare(
            &db,
            &crate::sync::DesktopConfig {
                api_base_url: format!("http://{addr}"),
                api_key: "device-key".into(),
                device_id: "till-a".into(),
                store_id: "store-1".into(),
                tenant_domain: String::new(),
                tenant_slug: String::new(),
            },
        )
        .unwrap();
        assert_eq!(prepared.token.as_deref(), Some("tok-live"));
        flush_with(
            &db,
            &crate::sync::DesktopConfig {
                api_base_url: format!("http://{addr}"),
                api_key: "device-key".into(),
                device_id: "till-a".into(),
                store_id: "store-1".into(),
                tenant_domain: String::new(),
                tenant_slug: String::new(),
            },
            prepared.token.as_deref(),
            true,
        )
        .unwrap();
        let _ = std::net::TcpStream::connect(addr);
        let _ = server.join();
        let requests = seen.lock().unwrap().clone();
        assert!(!requests.is_empty());
        assert!(requests[0].to_lowercase().contains("authorization: bearer tok-live"));
        let error: Option<String> = db
            .read(|conn| {
                conn.query_row(
                    "SELECT last_error FROM sync_queue WHERE entity_type = 'stock_adjustment'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_ne!(
            error.as_deref(),
            Some("Waiting for an online sign-in before this stock change can sync.")
        );
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn a_signed_in_stock_flush_without_a_token_counts_the_attempt_and_keeps_the_row() {
        let path = std::env::temp_dir().join(format!("stock-wait-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.read(|conn| {
            conn.execute(
                "INSERT INTO products (id, store_id, sku, barcode, name, category, price_cents, currency, is_serialized, stock_quantity)
                 VALUES ('p1', 'store-1', 'RICE', '111', 'Basmati rice', 'Dry', 100, 'AED', 0, 10)",
                [],
            )
            .map_err(|err| err.to_string())
        })
        .unwrap();
        db.save_register_session(
            &crate::auth::CashierProfile {
                id: "user-1".into(),
                username: "cashier".into(),
                full_name: "Cashier".into(),
                store_id: Some("store-1".into()),
                role_name: "Cashier".into(),
                permissions: vec!["pos:access".into(), "inventory:adjust_stock".into()],
                max_discount_bps: None,
                addon_modules: Vec::new(),
                addon_synced_at: 0,
                avatar_url: None,
            },
            "online",
            crate::auth::now_secs(),
            None,
        )
        .unwrap();
        adjust(
            &db,
            &json!({"adjustment_id": "adj-wait", "product_id": "p1", "store_id": "store-1", "mode": "add", "quantity": 2, "reason_code": "found", "note": "Found two bags on the shelf."}),
        )
        .unwrap();
        flush_with(
            &db,
            &crate::sync::DesktopConfig {
                api_base_url: "http://127.0.0.1:9".into(),
                api_key: "device-key".into(),
                device_id: "till-a".into(),
                store_id: "store-1".into(),
                tenant_domain: String::new(),
                tenant_slug: String::new(),
            },
            None,
            true,
        )
        .unwrap();
        let (status, attempts, error, payload): (String, i64, Option<String>, String) = db
            .read(|conn| {
                conn.query_row(
                    "SELECT status, attempts, last_error, payload FROM sync_queue WHERE entity_type = 'stock_adjustment'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(status, "pending");
        assert_eq!(attempts, 1);
        assert_eq!(
            error.as_deref(),
            Some("This register is signed in, but the online token is missing. Unlock again to sync this stock change.")
        );
        assert!(payload.contains("adj-wait"));
        let on_hand: f64 = db
            .read(|conn| {
                conn.query_row("SELECT stock_quantity FROM products WHERE id = 'p1'", [], |row| row.get(0))
                    .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(on_hand, 12.0);
        let _ = std::fs::remove_file(path);
    }
}
