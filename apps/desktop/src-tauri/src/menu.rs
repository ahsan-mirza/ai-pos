//! Cached copy of the business's menu modifiers so registers can sell modified items offline.

use std::time::Duration;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;

use crate::db::Db;
use crate::sync::DesktopConfig;

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS menu_cache (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            body TEXT NOT NULL,
            fetched_at INTEGER NOT NULL
        );",
    )
    .map_err(|err| err.to_string())
}

fn fetch(config: &DesktopConfig) -> Result<Value, String> {
    let response = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|err| err.to_string())?
        .get(format!("{}/api/v1/menu/register", config.api_base_url))
        .headers(config.auth_headers())
        .send()
        .map_err(|err| err.to_string())?;
    let status = response.status();
    if status.as_u16() == 403 {
        // Module switched off for this business: an empty menu, not an error.
        return Ok(serde_json::json!({ "groups": [], "products": {} }));
    }
    if !status.is_success() {
        return Err(format!("Menu request failed ({}).", status.as_u16()));
    }
    response.json().map_err(|err| err.to_string())
}

fn cached_body(db: &Db) -> Result<Value, String> {
    let cached: Option<String> = db.read(|conn| {
        conn.query_row("SELECT body FROM menu_cache WHERE id = 1", [], |row| {
            row.get(0)
        })
        .optional()
        .map_err(|err| err.to_string())
    })?;
    let cached = cached
        .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
        .unwrap_or_else(|| serde_json::json!({ "groups": [], "products": {} }));
    Ok(fill_option_prices(db, overlay_price_options(db, cached)))
}

/// Last menu stored on this till. Does not call the API.
pub fn cached(db: &Db) -> Result<Value, String> {
    cached_body(db)
}

/// The live menu when the API answers, else the last cached one, else an empty menu.
pub fn refresh(db: &Db, config: &DesktopConfig) -> Result<Value, String> {
    match fetch(config) {
        Ok(menu) => {
            let body = menu.to_string();
            db.transaction(|tx| {
                tx.execute(
                    "INSERT INTO menu_cache (id, body, fetched_at) VALUES (1, ?1, strftime('%s','now'))
                     ON CONFLICT(id) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at",
                    params![body],
                )
                .map_err(|err| err.to_string())?;
                Ok(())
            })?;
            Ok(fill_option_prices(db, menu))
        }
        Err(_) => cached_body(db),
    }
}

/// An option saved at zero uses the item's own price, so the register never offers a blank portion.
fn fill_option_prices(db: &Db, mut menu: Value) -> Value {
    let Some(groups) = menu
        .get_mut("price_options")
        .and_then(|value| value.as_object_mut())
    else {
        return menu;
    };
    let prices: std::collections::HashMap<String, i64> = db
        .read(|conn| {
            let mut statement = conn
                .prepare("SELECT id, price_cents FROM products")
                .map_err(|err| err.to_string())?;
            let rows = statement
                .query_map([], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
                })
                .map_err(|err| err.to_string())?;
            rows.collect::<Result<_, _>>()
                .map_err(|err: rusqlite::Error| err.to_string())
        })
        .unwrap_or_default();
    for (product_id, rows) in groups {
        let Some(shelf) = prices.get(product_id).copied() else {
            continue;
        };
        let Some(list) = rows.as_array_mut() else {
            continue;
        };
        for option in list {
            let cents = option
                .get("price_cents")
                .and_then(|value| value.as_i64())
                .unwrap_or(0);
            if cents <= 0 && shelf > 0 {
                if let Some(object) = option.as_object_mut() {
                    object.insert("price_cents".into(), Value::from(shelf));
                }
            }
        }
    }
    menu
}

/// Older menu documents omit priced options. The signed register_menu rows fill that gap offline.
fn overlay_price_options(db: &Db, mut menu: Value) -> Value {
    if menu.get("price_options").is_some() {
        return menu;
    }
    let Ok(payloads) = db.config_payloads("menu") else {
        return menu;
    };
    let mut grouped = serde_json::Map::new();
    for text in payloads {
        let Ok(value) = serde_json::from_str::<Value>(&text) else {
            continue;
        };
        if value.get("kind").and_then(|item| item.as_str()) != Some("price_option") {
            continue;
        }
        if !value
            .get("is_active")
            .and_then(|item| item.as_bool())
            .unwrap_or(true)
        {
            continue;
        }
        let Some(product_id) = value.get("product_id").and_then(|item| item.as_str()) else {
            continue;
        };
        let list = grouped
            .entry(product_id.to_string())
            .or_insert_with(|| Value::Array(Vec::new()));
        if let Some(rows) = list.as_array_mut() {
            rows.push(value);
        }
    }
    grouped.retain(|_, value| value.as_array().is_some_and(|rows| rows.len() >= 2));
    if grouped.is_empty() {
        return menu;
    }
    if let Some(object) = menu.as_object_mut() {
        object.insert("price_options".to_string(), Value::Object(grouped));
    }
    menu
}

#[tauri::command]
pub async fn refresh_menu(state: tauri::State<'_, crate::AppState>) -> Result<Value, String> {
    let db = state.db.clone();
    let config = state.config.clone();
    tauri::async_runtime::spawn_blocking(move || refresh(&db, &config))
        .await
        .map_err(|err| err.to_string())?
}

#[tauri::command]
pub fn cached_menu(state: tauri::State<'_, crate::AppState>) -> Result<Value, String> {
    cached(&state.db)
}
