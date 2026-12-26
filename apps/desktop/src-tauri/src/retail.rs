//! Pass-through to the retail API (gift cards, customer history, holds, tax-free forms, alterations, online
//! orders) with the register's own credentials. Paths are whitelisted; errors come back as JSON
//! {status, code, message} so a screen can tell a refusal from being offline.

use std::time::Duration;

use serde_json::{json, Value};

use crate::AppState;

  const PREFIXES: [&str; 43] = [
    "/api/v1/gift-cards",
    "/api/v1/customers",
    "/api/v1/quotes",
    "/api/v1/tax-free",
    "/api/v1/repairs",
    "/api/v1/reorders",
    "/api/v1/online-orders",
    "/api/v1/returns/receipts",
    "/api/v1/users/register-staff",
    "/api/v1/users/me/preferences",
    "/api/v1/catalog/attributes",
    "/api/v1/grocery",
    "/api/v1/rentals",
    "/api/v1/inventory",
    "/api/v1/products",
    "/api/v1/catalogue/workbook",
    "/api/v1/categories",
    "/api/v1/brands",
    "/api/v1/product-models",
    "/api/v1/units",
    "/api/v1/price-lists",
    "/api/v1/pricing",
    "/api/v1/serials",
    "/api/v1/replenishment",
    "/api/v1/pharmacy",
    "/api/v1/recipes",
    "/api/v1/menu/products",
    "/api/v1/menu/modifier-groups",
    "/api/v1/menu/modifier-templates",
    "/api/v1/stores",
    "/api/v1/laundry",
    "/api/v1/terminals",
    "/api/v1/sales",
    "/api/v1/expenses",
    "/api/v1/payables",
    "/api/v1/settings",
    // Roles & permission matrices (POS parity with Business Pro).
    "/api/v1/roles",
    // Loyalty rules edited from Customers & loyalty settings.
    "/api/v1/loyalty",
    // Delivery / messaging channels for Alerts settings.
    "/api/v1/channels",
    // Foreign currency board for Finance & currency.
    "/api/v1/currencies",
    // Business Pro audit trail (read + export). Writes still go through audit::flush → /sync.
    "/api/v1/audit-logs",
    // Cancellation / void report for the Void & waste register screen.
    "/api/v1/reports",
    // Plan summary only — not checkout, marketplace purchase, or subscription changes.
    "/api/v1/billing/access",
];

fn safe(path: &str) -> bool {
    PREFIXES.iter().any(|prefix| {
        path == *prefix
            || path.starts_with(&format!("{prefix}/"))
            || path.starts_with(&format!("{prefix}?"))
    }) && !path.contains("..")
        && path
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "/-_?=&:.%+".contains(c))
}

/// Empty payload for a GET the register has not cached yet.
/// Offset lists stay `{ rows, total }`. Limit-only lists that the API returns as arrays stay arrays.
fn empty_offline_get(path: &str) -> Option<Value> {
    let bare = path.split('?').next().unwrap_or(path);
    if path.contains("offset=") {
        return Some(json!({ "rows": [], "total": 0 }));
    }
    if bare == "/api/v1/pricing/matrix" {
        return Some(json!({ "currency": "", "rows": [], "brands": [] }));
    }
    if bare == "/api/v1/inventory/batches" {
        return Some(json!({ "rows": [], "total": 0 }));
    }
    if bare == "/api/v1/serials/search" {
        return Some(json!({ "match": "none", "rows": [], "hint": null }));
    }
    if matches!(
        bare,
        "/api/v1/stores"
            | "/api/v1/categories"
            | "/api/v1/brands"
            | "/api/v1/units"
            | "/api/v1/products"
            | "/api/v1/products/search"
            | "/api/v1/pharmacy/products"
            | "/api/v1/product-models"
            | "/api/v1/inventory/suppliers"
            | "/api/v1/inventory/counts"
            | "/api/v1/inventory/movements"
            | "/api/v1/expenses/suppliers"
            | "/api/v1/payables/suppliers"
            | "/api/v1/expenses"
            | "/api/v1/expenses/categories"
            | "/api/v1/sales"
            | "/api/v1/recipes"
            | "/api/v1/price-lists"
            | "/api/v1/price-lists/changes"
            | "/api/v1/menu/modifier-groups"
    ) || path.contains("limit=")
    {
        return Some(json!([]));
    }
    None
}

fn with_total(path: &str, body: Value, total: Option<&str>) -> Value {
    if !path.contains("offset=") {
        return body;
    }
    let Some(total) = total.and_then(|value| value.parse::<u64>().ok()) else {
        return body;
    };
    match body {
        Value::Array(rows) => json!({ "rows": rows, "total": total }),
        other => other,
    }
}

fn failure(status: u16, code: &str, message: &str) -> String {
    failure_with(status, code, message, "")
}

fn failure_with(status: u16, code: &str, message: &str, request_id: &str) -> String {
    json!({
        "status": status,
        "code": code,
        "message": message,
        "request_id": request_id,
    })
    .to_string()
}

/// Laundry routes need the cashier token. A terminal key alone is not that session.
pub(crate) fn laundry_blocked(path: &str, has_user_token: bool) -> bool {
    path.starts_with("/api/v1/laundry") && !has_user_token
}

/// Audit trail reads need the cashier token (`audit:read`). Offline unlock has none.
pub(crate) fn audit_blocked(path: &str, has_user_token: bool) -> bool {
    path.starts_with("/api/v1/audit-logs") && !has_user_token
}

fn has_user_token(user_token: &Option<String>) -> bool {
    user_token
        .as_ref()
        .map(|token| !token.trim().is_empty())
        .unwrap_or(false)
}

fn signed_in_refusal(status: u16, value: &Value) -> bool {
    if status != 401 && status != 403 {
        return false;
    }
    let message = value["error"]["message"]
        .as_str()
        .or_else(|| value["message"].as_str())
        .unwrap_or("");
    message.to_ascii_lowercase().contains("requires a signed-in user")
}

fn local_or_copy(
    db: &crate::db::Db,
    session: &crate::auth::Session,
    method: &str,
    path: &str,
    body: Option<&Value>,
) -> Result<Value, String> {
    if let Some(local) = local_retail(db, session, method, path, body)? {
        return Ok(local);
    }
    if method == "GET" {
        if let Some(empty) = empty_offline_get(path) {
            return Ok(empty);
        }
        return Err(failure(0, "offline", "Using this register’s copy."));
    }
    Err(failure(
        0,
        "offline",
        "Using this register’s copy.",
    ))
}

fn audit_export_path(path: &str) -> bool {
    path == "/api/v1/audit-logs/export"
        || path.starts_with("/api/v1/audit-logs/export?")
}

fn api_refusal(status: u16, value: &Value, header_id: &str) -> String {
    let code = value["error"]["code"].as_str().unwrap_or("rejected");
    let message = value["error"]["message"]
        .as_str()
        .unwrap_or("The server refused the request.");
    let request_id = value["request_id"]
        .as_str()
        .filter(|item| !item.is_empty())
        .or_else(|| {
            value["error"]["request_id"]
                .as_str()
                .filter(|item| !item.is_empty())
        })
        .unwrap_or(header_id);
    let mut body = serde_json::from_str::<Value>(&failure_with(status, code, message, request_id))
        .unwrap_or(Value::Null);
    if value["error"]["details"].is_object() || value["error"]["details"].is_array() {
        body["details"] = value["error"]["details"].clone();
    }
    if value["error"]["field_errors"].is_object() {
        body["field_errors"] = value["error"]["field_errors"].clone();
    }
    body.to_string()
}

fn header_request_id(headers: &reqwest::header::HeaderMap) -> String {
    headers
        .get("x-request-id")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("")
        .to_string()
}

#[tauri::command]
pub async fn retail_request(
    state: tauri::State<'_, AppState>,
    method: String,
    path: String,
    body: Option<Value>,
) -> Result<Value, String> {
    let session = state
        .session()?
        .ok_or_else(|| failure(401, "locked", "Unlock the register first."))?;
    let user_token = state
        .user_token
        .lock()
        .map_err(|err| err.to_string())?
        .clone();
    if laundry_blocked(&path, has_user_token(&user_token))
        || audit_blocked(&path, has_user_token(&user_token))
    {
        return Err(failure(
            0,
            "offline",
            "This action needs a connection to the server.",
        ));
    }
    if !safe(&path) {
        return Err(failure(
            400,
            "invalid_path",
            "That request is not allowed from the register.",
        ));
    }
    let config = state.config.clone();
    let db = state.db.clone();
    let offline_session = session.mode == "offline";
    let tokenless = !has_user_token(&user_token);
    tauri::async_runtime::spawn_blocking(move || {
        // A local session without a Bearer token must not call user-only routes as the device.
        if offline_session || tokenless {
            return local_or_copy(&db, &session, &method, &path, body.as_ref());
        }
        let client = reqwest::blocking::Client::builder()
            .connect_timeout(Duration::from_secs(2))
            .timeout(Duration::from_secs(10))
            .build()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        let url = format!("{}{}", config.api_base_url, path);
        let request = match method.as_str() {
            "GET" => client.get(&url),
            "POST" => client.post(&url).json(&body.clone().unwrap_or_else(|| json!({}))),
            "PATCH" => client.patch(&url).json(&body.clone().unwrap_or_else(|| json!({}))),
            "PUT" => client.put(&url).json(&body.clone().unwrap_or_else(|| json!({}))),
            "DELETE" => client.delete(&url),
            _ => return Err(failure(400, "invalid_method", "Unsupported method.")),
        };
        let request = request.headers(config.auth_headers());
        let request = if let Some(token) = &user_token {
            request.header("Authorization", format!("Bearer {token}"))
        } else {
            request
        };
        let response = match request.send() {
            Ok(response) => response,
            Err(err) => {
                if let Some(local) = local_retail(&db, &session, &method, &path, body.as_ref())? {
                    return Ok(local);
                }
                return Err(failure(0, "offline", &format!("The server is unreachable: {err}")));
            }
        };
        let status = response.status();
        let header_id = header_request_id(response.headers());
        let total = response
            .headers()
            .get("x-total-count")
            .and_then(|value| value.to_str().ok())
            .map(str::to_owned);
        let value: Value = response.json().unwrap_or(Value::Null);
        let value = with_total(&path, value, total.as_deref());
        if !status.is_success() {
            if signed_in_refusal(status.as_u16(), &value) {
                return local_or_copy(&db, &session, &method, &path, body.as_ref());
            }
            return Err(api_refusal(status.as_u16(), &value, &header_id));
        }
        if method == "GET" {
            let _ = crate::api_cache::remember(&db, &path, &value);
            let _ = crate::customers::remember_response(&db, &path, &value);
        } else {
            let _ = crate::customers::remember_response(&db, &path, &value);
        }
        Ok(value)
    })
    .await
    .map_err(|err| failure(0, "offline", &err.to_string()))?
}

fn local_retail(
    db: &crate::db::Db,
    session: &crate::auth::Session,
    method: &str,
    path: &str,
    body: Option<&Value>,
) -> Result<Option<Value>, String> {
    if method == "GET" {
        if let Some(local) = crate::customers::serve_get(db, path).map_err(|err| failure(0, "offline", &err))? {
            return Ok(Some(local));
        }
        let bare = path.split('?').next().unwrap_or(path);
        if bare == "/api/v1/inventory/stock" {
            let query = path.split('?').nth(1).unwrap_or("");
            let param = |key: &str| {
                query.split('&').find_map(|pair| {
                    let (name, value) = pair.split_once('=')?;
                    (name == key).then(|| value.replace('+', " "))
                })
            };
            let summary = crate::stock_local::summary(
                db,
                &param("store_id").unwrap_or_default(),
                &param("q").unwrap_or_default(),
                &param("status").unwrap_or_default(),
                &param("view").unwrap_or_else(|| "stock".into()),
            )
            .map_err(|err| failure(0, "offline", &err))?;
            return Ok(Some(summary));
        }
        if let Some(cached) = crate::api_cache::cached(db, path).map_err(|err| failure(0, "offline", &err))? {
            return Ok(Some(cached));
        }
        if let Some(cached) = crate::api_cache::cached_prefix(db, bare).map_err(|err| failure(0, "offline", &err))? {
            return Ok(Some(cached));
        }
        if bare == "/api/v1/expenses" {
            return Ok(Some(json!({
                "items": [],
                "total_cents": 0,
                "recoverable_tax_cents": 0,
                "by_category": []
            })));
        }
        if let Some(store_id) = bare.strip_prefix("/api/v1/expenses/petty-cash/") {
            if !store_id.is_empty() && !store_id.contains('/') {
                let balance = crate::local_expenses::cached_petty(db, store_id)
                    .map_err(|err| failure(0, "offline", &err))?
                    .unwrap_or(0);
                return Ok(Some(json!({
                    "store_id": store_id,
                    "store_code": "",
                    "balance_cents": balance,
                    "entries": []
                })));
            }
        }
        // A list the register has never downloaded is empty offline, not a blocker.
        if let Some(empty) = empty_offline_get(path) {
            return Ok(Some(empty));
        }
        return Ok(None);
    }
    let payload = body.cloned().unwrap_or_else(|| json!({}));
    if let Some(saved) = crate::customers::serve_write(db, session, method, path, &payload)
        .map_err(|err| failure(422, "invalid", &err))?
    {
        return Ok(Some(saved));
    }
    if method == "POST" && path.split('?').next() == Some("/api/v1/inventory/adjust") {
        let saved = crate::stock_local::adjust(db, &payload).map_err(|err| failure(422, "invalid", &err))?;
        return Ok(Some(saved));
    }
    if supplier_write(method, path) {
        let saved = save_supplier(db, method, path, &payload).map_err(|err| failure(422, "invalid", &err))?;
        crate::api_cache::enqueue(db, method, path, Some(&payload)).map_err(|err| failure(0, "offline", &err))?;
        return Ok(Some(saved));
    }
    // Other tenant writes stay on the register and replay when the server is reachable.
    if matches!(method, "POST" | "PATCH" | "PUT" | "DELETE") && !online_only(path) {
        crate::api_cache::enqueue(db, method, path, Some(&payload)).map_err(|err| failure(0, "offline", &err))?;
        let mut saved = payload;
        if saved.get("id").and_then(Value::as_str).unwrap_or("").is_empty() {
            if let Some(object) = saved.as_object_mut() {
                object.insert("id".into(), json!(crate::api_cache::new_id()));
            }
        }
        remember_write(db, path, &saved);
        return Ok(Some(saved));
    }
    Ok(None)
}

fn online_only(path: &str) -> bool {
    path.contains("/statements/send")
        || path.starts_with("/api/v1/billing")
        || path.contains("/export")
        || path.starts_with("/api/v1/audit-logs")
}

fn supplier_write(method: &str, path: &str) -> bool {
    let bare = path.split('?').next().unwrap_or(path);
    (method == "POST" && (bare == "/api/v1/payables/suppliers" || bare == "/api/v1/inventory/suppliers"))
        || (method == "PUT" && bare.starts_with("/api/v1/payables/suppliers/"))
}

fn save_supplier(db: &crate::db::Db, method: &str, path: &str, body: &Value) -> Result<Value, String> {
    let id = if method == "PUT" {
        path.trim_start_matches("/api/v1/payables/suppliers/")
            .split('/')
            .next()
            .unwrap_or("")
            .to_string()
    } else {
        body.get("id")
            .and_then(Value::as_str)
            .map(str::to_string)
            .unwrap_or_else(crate::api_cache::new_id)
    };
    let mut saved = body.clone();
    if let Some(object) = saved.as_object_mut() {
        object.insert("id".into(), json!(id.clone()));
        object.entry("code").or_insert(json!("NEW"));
        object.entry("is_active").or_insert(json!(true));
        object.entry("batch_count").or_insert(json!(0));
        object.entry("lead_time_days").or_insert(json!(0));
        object.entry("moq").or_insert(json!(0));
        object.entry("pack_size").or_insert(json!(0));
        object.entry("payment_terms_days").or_insert(json!(0));
    }
    for list_path in ["/api/v1/inventory/suppliers", "/api/v1/expenses/suppliers", "/api/v1/payables/suppliers"] {
        let mut rows = crate::api_cache::cached_prefix(db, list_path)?
            .and_then(|value| value.as_array().cloned())
            .unwrap_or_default();
        rows.retain(|row| row.get("id").and_then(Value::as_str) != Some(id.as_str()));
        rows.push(saved.clone());
        crate::api_cache::remember(db, list_path, &Value::Array(rows))?;
    }
    Ok(saved)
}

fn remember_write(db: &crate::db::Db, path: &str, saved: &Value) {
    let bare = path.split('?').next().unwrap_or(path);
    let collection = bare.rsplit_once('/').map(|(head, _)| head).unwrap_or(bare);
    if let Ok(Some(Value::Array(mut rows))) = crate::api_cache::cached_prefix(db, collection) {
        let id = saved.get("id").and_then(Value::as_str);
        rows.retain(|row| row.get("id").and_then(Value::as_str) != id);
        rows.push(saved.clone());
        let _ = crate::api_cache::remember(db, collection, &Value::Array(rows));
    }
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    fn value(byte: u8) -> Result<u8, String> {
        match byte {
            b'A'..=b'Z' => Ok(byte - b'A'),
            b'a'..=b'z' => Ok(byte - b'a' + 26),
            b'0'..=b'9' => Ok(byte - b'0' + 52),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err(failure(400, "invalid_file", "The photo could not be read.")),
        }
    }
    let bytes: Vec<u8> = input
        .bytes()
        .filter(|byte| !byte.is_ascii_whitespace())
        .collect();
    if bytes.is_empty() || bytes.len() % 4 != 0 {
        return Err(failure(400, "invalid_file", "The photo could not be read."));
    }
    let mut out = Vec::with_capacity(bytes.len() / 4 * 3);
    for chunk in bytes.chunks(4) {
        let padding = chunk.iter().filter(|byte| **byte == b'=').count();
        let first = value(chunk[0])?;
        let second = value(chunk[1])?;
        let third = if chunk[2] == b'=' {
            0
        } else {
            value(chunk[2])?
        };
        let fourth = if chunk[3] == b'=' {
            0
        } else {
            value(chunk[3])?
        };
        let packed = ((first as u32) << 18)
            | ((second as u32) << 12)
            | ((third as u32) << 6)
            | fourth as u32;
        out.push((packed >> 16) as u8);
        if padding < 2 {
            out.push((packed >> 8) as u8);
        }
        if padding < 1 {
            out.push(packed as u8);
        }
    }
    Ok(out)
}

/// Multipart photo upload. The catalogue service re-encodes the file; the register does not store the bytes itself.
#[tauri::command]
pub async fn retail_upload(
    state: tauri::State<'_, AppState>,
    path: String,
    filename: String,
    content_type: String,
    data_base64: String,
) -> Result<Value, String> {
    state
        .session()?
        .ok_or_else(|| failure(401, "locked", "Unlock the register first."))?;
    let user_token = state
        .user_token
        .lock()
        .map_err(|err| err.to_string())?
        .clone();
    if laundry_blocked(&path, has_user_token(&user_token)) {
        return Err(failure(
            0,
            "offline",
            "Photo upload needs a connection to the server.",
        ));
    }
    if !has_user_token(&user_token) {
        return Err(failure(
            0,
            "offline",
            "Using this register’s copy.",
        ));
    }
    if !safe(&path) || !path.contains("/images") {
        return Err(failure(
            400,
            "invalid_path",
            "That upload is not allowed from the register.",
        ));
    }
    if data_base64.len() > 7_000_000 {
        return Err(failure(
            413,
            "file_too_large",
            "Photos are limited to 5 MB.",
        ));
    }
    let bytes = decode_base64(&data_base64)?;
    if bytes.len() > 5 * 1024 * 1024 {
        return Err(failure(
            413,
            "file_too_large",
            "Photos are limited to 5 MB.",
        ));
    }
    let config = state.config.clone();
    let safe_name: String = filename
        .chars()
        .map(|char| {
            if char.is_ascii_alphanumeric() || ".-_".contains(char) {
                char
            } else {
                '-'
            }
        })
        .take(80)
        .collect();
    tauri::async_runtime::spawn_blocking(move || {
        let client = reqwest::blocking::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        let part = reqwest::blocking::multipart::Part::bytes(bytes)
            .file_name(if safe_name.is_empty() {
                "photo.webp".to_string()
            } else {
                safe_name
            })
            .mime_str(&content_type)
            .map_err(|_| failure(415, "unsupported_file", "Upload a JPEG, PNG or WebP photo."))?;
        let form = reqwest::blocking::multipart::Form::new().part("file", part);
        let url = format!("{}{}", config.api_base_url, path);
        let request = client
            .post(&url)
            .multipart(form)
            .headers(config.auth_headers());
        let request = if let Some(token) = &user_token {
            request.header("Authorization", format!("Bearer {token}"))
        } else {
            request
        };
        let response = request
            .send()
            .map_err(|err| failure(0, "offline", &format!("The server is unreachable: {err}")))?;
        let status = response.status();
        let header_id = header_request_id(response.headers());
        let value: Value = response.json().unwrap_or(Value::Null);
        if !status.is_success() {
            if signed_in_refusal(status.as_u16(), &value) {
                return Err(failure(0, "offline", "Using this register’s copy."));
            }
            return Err(api_refusal(status.as_u16(), &value, &header_id));
        }
        Ok(value)
    })
    .await
    .map_err(|err| failure(0, "offline", &err.to_string()))?
}

fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((input.len() + 2) / 3 * 4);
    for chunk in input.chunks(3) {
        let first = chunk[0] as u32;
        let second = chunk.get(1).copied().unwrap_or(0) as u32;
        let third = chunk.get(2).copied().unwrap_or(0) as u32;
        let packed = (first << 16) | (second << 8) | third;
        out.push(TABLE[((packed >> 18) & 63) as usize] as char);
        out.push(TABLE[((packed >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((packed >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(packed & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn attachment_name(headers: &reqwest::header::HeaderMap) -> String {
    headers
        .get(reqwest::header::CONTENT_DISPOSITION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split("filename=").nth(1))
        .map(|value| value.trim().trim_matches('"').to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| "AxizPOS_Product_Menu.xlsx".to_string())
}

fn workbook_key(value: &str) -> bool {
    let length = value.len();
    (8..=128).contains(&length)
        && value
            .chars()
            .all(|char| char.is_ascii_alphanumeric() || "._:-".contains(char))
}

/// Authorized audit trail file download (CSV / PDF / JSON). Requires a signed-in user token.
#[tauri::command]
pub async fn retail_audit_export(
    state: tauri::State<'_, AppState>,
    path: String,
) -> Result<Value, String> {
    let session = state
        .session()?
        .ok_or_else(|| failure(401, "locked", "Unlock the register first."))?;
    let user_token = state
        .user_token
        .lock()
        .map_err(|err| err.to_string())?
        .clone();
    if session.mode == "offline" || user_token.is_none() {
        return Err(failure(
            0,
            "offline",
            "Audit export needs a connection to the server.",
        ));
    }
    if !safe(&path) || !audit_export_path(&path) {
        return Err(failure(
            400,
            "invalid_path",
            "That audit export request is not allowed from the register.",
        ));
    }
    let config = state.config.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let client = reqwest::blocking::Client::builder()
            .timeout(Duration::from_secs(60))
            .build()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        let url = format!("{}{}", config.api_base_url, path);
        let request = client
            .get(&url)
            .headers(config.auth_headers())
            .header("Authorization", format!("Bearer {}", user_token.unwrap()));
        let response = request
            .send()
            .map_err(|err| failure(0, "offline", &format!("The server is unreachable: {err}")))?;
        let status = response.status();
        let header_id = header_request_id(response.headers());
        let disposition = response
            .headers()
            .get(reqwest::header::CONTENT_DISPOSITION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.split("filename=").nth(1))
            .map(|value| value.trim().trim_matches('"').to_string())
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "audit-trail.csv".to_string());
        let payload = response
            .bytes()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        if status.is_success() {
            return Ok(json!({
                "status": status.as_u16(),
                "filename": disposition,
                "content_base64": encode_base64(&payload),
            }));
        }
        let value: Value = serde_json::from_slice(&payload).unwrap_or(Value::Null);
        Err(api_refusal(status.as_u16(), &value, &header_id))
    })
    .await
    .map_err(|err| failure(0, "offline", &err.to_string()))?
}

/// Excel download and upload for the product workbook. A validation refusal still returns the report.
#[tauri::command]
pub async fn retail_workbook(
    state: tauri::State<'_, AppState>,
    method: String,
    path: String,
    filename: Option<String>,
    content_base64: Option<String>,
    fields: Option<std::collections::HashMap<String, String>>,
    idempotency_key: Option<String>,
) -> Result<Value, String> {
    let session = state
        .session()?
        .ok_or_else(|| failure(401, "locked", "Unlock the register first."))?;
    let user_token = state
        .user_token
        .lock()
        .map_err(|err| err.to_string())?
        .clone();
    if session.mode == "offline" || user_token.is_none() {
        return Err(failure(
            0,
            "offline",
            "Import and export need a connection to the server. Nothing was changed.",
        ));
    }
    if !safe(&path) || !path.starts_with("/api/v1/catalogue/workbook") {
        return Err(failure(
            400,
            "invalid_path",
            "That workbook request is not allowed from the register.",
        ));
    }
    if method != "GET" && method != "POST" {
        return Err(failure(400, "invalid_method", "Unsupported method."));
    }
    if let Some(key) = &idempotency_key {
        if !workbook_key(key) {
            return Err(failure(
                422,
                "invalid_request",
                "Idempotency-Key is invalid.",
            ));
        }
    }
    let bytes = match content_base64 {
        Some(encoded) if method == "POST" => {
            if encoded.len() > 14_000_000 {
                return Err(failure(
                    413,
                    "file_too_large",
                    "The workbook is larger than 10 MB.",
                ));
            }
            let decoded = decode_base64(&encoded)
                .map_err(|_| failure(400, "invalid_file", "The workbook could not be read."))?;
            if decoded.len() > 10 * 1024 * 1024 {
                return Err(failure(
                    413,
                    "file_too_large",
                    "The workbook is larger than 10 MB.",
                ));
            }
            Some(decoded)
        }
        _ => None,
    };
    let config = state.config.clone();
    let safe_name: String = filename
        .unwrap_or_else(|| "workbook.xlsx".to_string())
        .chars()
        .map(|char| {
            if char.is_ascii_alphanumeric() || ".-_".contains(char) {
                char
            } else {
                '-'
            }
        })
        .take(80)
        .collect();
    tauri::async_runtime::spawn_blocking(move || {
        let client = reqwest::blocking::Client::builder()
            .timeout(Duration::from_secs(60))
            .build()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        let url = format!("{}{}", config.api_base_url, path);
        let request = if method == "GET" {
            client.get(&url)
        } else {
            let mut form = reqwest::blocking::multipart::Form::new();
            if let Some(payload) = bytes {
                let name = if safe_name.is_empty() {
                    "workbook.xlsx".to_string()
                } else {
                    safe_name
                };
                let part = reqwest::blocking::multipart::Part::bytes(payload)
                    .file_name(name)
                    .mime_str("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                    .map_err(|_| failure(415, "unsupported_file", "Upload an .xlsx workbook."))?;
                form = form.part("file", part);
            }
            if let Some(fields) = fields {
                for key in ["mode", "job_id", "confirm"] {
                    if let Some(value) = fields.get(key) {
                        form = form.text(key, value.clone());
                    }
                }
            }
            client.post(&url).multipart(form)
        };
        let request = request.headers(config.auth_headers());
        let request = match &user_token {
            Some(token) => request.header("Authorization", format!("Bearer {token}")),
            None => request,
        };
        let request = match idempotency_key {
            Some(key) => request.header("Idempotency-Key", key),
            None => request,
        };
        let response = request
            .send()
            .map_err(|err| failure(0, "offline", &format!("The server is unreachable: {err}")))?;
        let status = response.status();
        let header_id = header_request_id(response.headers());
        let disposition = attachment_name(response.headers());
        let spreadsheet = response
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|value| value.to_str().ok())
            .unwrap_or("")
            .contains("spreadsheetml");
        let payload = response
            .bytes()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        if spreadsheet && status.is_success() {
            return Ok(json!({
                "status": status.as_u16(),
                "filename": disposition,
                "content_base64": encode_base64(&payload),
            }));
        }
        let value: Value = serde_json::from_slice(&payload).unwrap_or(Value::Null);
        if status.is_success() || (status.as_u16() == 422 && value.get("job_id").is_some()) {
            return Ok(json!({ "status": status.as_u16(), "body": value }));
        }
        Err(api_refusal(status.as_u16(), &value, &header_id))
    })
    .await
    .map_err(|err| failure(0, "offline", &err.to_string()))?
}

#[cfg(test)]
mod tests {
    use super::{api_refusal, audit_blocked, audit_export_path, laundry_blocked, safe};
    use serde_json::json;

    #[test]
    fn only_retail_paths_pass() {
        assert!(safe("/api/v1/gift-cards/GC-AAAA-BBBB-CCCC"));
        assert!(safe("/api/v1/gift-cards/product"));
        assert!(safe(
            "/api/v1/customers/123e4567-e89b-12d3-a456-426614174000/history?limit=10"
        ));
        assert!(safe("/api/v1/online-orders?status=NEW"));
        assert!(safe("/api/v1/reorders/occurrences?view=due"));
        assert!(!safe("/api/v1/reordersx"));
        assert!(safe("/api/v1/inventory/stock?store_id=s-1&status=low"));
        assert!(safe("/api/v1/products"));
        assert!(safe("/api/v1/catalogue/workbook/template"));
        assert!(safe("/api/v1/catalogue/workbook/export?q=rice"));
        assert!(!safe("/api/v1/catalogue/photos"));
        assert!(safe("/api/v1/sales?limit=50"));
        assert!(safe("/api/v1/expenses?from=2026-11-01&to=2026-11-25"));
        assert!(safe("/api/v1/payables/summary"));
        assert!(safe("/api/v1/inventory/suppliers"));
        assert!(safe("/api/v1/expenses/petty-cash/top-up"));
        assert!(safe("/api/v1/sales/123e4567-e89b-12d3-a456-426614174000"));
        assert!(!safe("/api/v1/sales-orders"));
        assert!(safe(
            "/api/v1/menu/products/123e4567-e89b-12d3-a456-426614174000/price-options"
        ));
        assert!(safe("/api/v1/menu/modifier-groups"));
        assert!(safe(
            "/api/v1/menu/modifier-groups/123e4567-e89b-12d3-a456-426614174000?detach=true"
        ));
        assert!(safe("/api/v1/menu/modifier-templates"));
        assert!(!safe("/api/v1/menu/combos"));
        assert!(safe("/api/v1/pharmacy/lots/123/release"));
        assert!(safe("/api/v1/laundry/production/board"));
        assert!(safe("/api/v1/laundry/orders?q=LD-7B77A286"));
        assert!(!safe("/api/v1/laundryx"));
        assert!(safe("/api/v1/users/register-staff?store_id=s-1"));
        assert!(safe("/api/v1/users/me/preferences"));
        assert!(safe("/api/v1/users/me/preferences/product-catalogue-view"));
        assert!(!safe("/api/v1/users"));
        assert!(!safe("/api/v1/users/123"));
        assert!(!safe("/api/v1/users/me"));
        assert!(!safe("/api/v1/gift-cards/../users"));
        assert!(safe("/api/v1/settings"));
        assert!(safe("/api/v1/settings/identity"));
        assert!(!safe("/api/v1/settingsx"));
        assert!(!safe("/api/v1/gift-cardsx"));
        assert!(safe("/api/v1/billing/access"));
        assert!(!safe("/api/v1/billing/checkout"));
        assert!(!safe("/api/v1/billing/addons/loyalty/checkout"));
        assert!(safe("/api/v1/audit-logs"));
        assert!(safe("/api/v1/reports/cancellations?from=2026-01-01&to=2026-01-31"));
        assert!(!safe("/api/v1/reportsx"));
        assert!(safe("/api/v1/audit-logs/summary?since=2026-12-01T00:00:00.000Z"));
        assert!(safe("/api/v1/audit-logs/facets"));
        assert!(safe(
            "/api/v1/audit-logs/123e4567-e89b-12d3-a456-426614174000"
        ));
        assert!(safe("/api/v1/audit-logs/export?format=csv"));
        assert!(!safe("/api/v1/audit-logsx"));
    }

    #[test]
    fn laundry_without_a_user_token_does_not_reach_the_api() {
        assert!(laundry_blocked("/api/v1/laundry/production/board", false));
        assert!(laundry_blocked(
            "/api/v1/laundry/orders?q=LD-7B77A286",
            false
        ));
        assert!(!laundry_blocked("/api/v1/laundry/production/board", true));
        assert!(!laundry_blocked("/api/v1/products", false));
    }

    #[test]
    fn audit_without_a_user_token_does_not_reach_the_api() {
        assert!(audit_blocked("/api/v1/audit-logs", false));
        assert!(audit_blocked("/api/v1/audit-logs/summary", false));
        assert!(audit_blocked("/api/v1/audit-logs/export?format=csv", false));
        assert!(!audit_blocked("/api/v1/audit-logs", true));
        assert!(!audit_blocked("/api/v1/products", false));
        assert!(audit_export_path("/api/v1/audit-logs/export"));
        assert!(audit_export_path("/api/v1/audit-logs/export?format=pdf"));
        assert!(!audit_export_path("/api/v1/audit-logs"));
        assert!(!audit_export_path("/api/v1/audit-logs/summary"));
    }

    #[test]
    fn api_refusal_keeps_the_request_id() {
        let value = json!({
            "error": {"code": "forbidden", "message": "You do not have permission for this action."},
            "request_id": "req-laundry-1"
        });
        let raw = api_refusal(403, &value, "");
        assert!(raw.contains("\"status\":403"));
        assert!(raw.contains("req-laundry-1"));
        assert!(raw.contains("You do not have permission"));
        let fields = api_refusal(
            422,
            &json!({
                "error": {
                    "code": "invalid_request",
                    "message": "Enter the contact name.",
                    "details": {"fields": {"name": "Enter the contact name."}},
                    "field_errors": {"name": "Enter the contact name."}
                }
            }),
            "req-form",
        );
        assert!(fields.contains("\"field_errors\""));
        assert!(fields.contains("Enter the contact name."));
        let from_header = api_refusal(
            401,
            &json!({"error": {"code": "invalid_token", "message": "Expired."}}),
            "hdr-9",
        );
        assert!(from_header.contains("hdr-9"));
    }

    #[test]
    fn offset_lists_keep_their_total() {
        let body = serde_json::json!([{"id": "a"}]);
        let wrapped = super::with_total("/api/v1/repairs?offset=0&limit=25", body, Some("4"));
        assert_eq!(wrapped["total"], 4);
        assert_eq!(wrapped["rows"][0]["id"], "a");
        let plain = serde_json::json!([{"id": "a"}]);
        assert!(super::with_total("/api/v1/repairs?limit=30", plain, Some("4")).is_array());
    }

    #[test]
    fn offline_limit_lists_keep_the_online_shape() {
        let products = super::empty_offline_get("/api/v1/products?limit=500&store_id=s-1").unwrap();
        assert!(products.is_array());
        let stores = super::empty_offline_get("/api/v1/stores?limit=200").unwrap();
        assert!(stores.is_array());
        let page = super::empty_offline_get("/api/v1/repairs?offset=0&limit=25").unwrap();
        assert_eq!(page["total"], 0);
        assert!(page["rows"].is_array());
        let matrix = super::empty_offline_get("/api/v1/pricing/matrix?limit=1000").unwrap();
        assert!(matrix["rows"].is_array());
        assert_eq!(matrix["currency"], "");
        let batches = super::empty_offline_get("/api/v1/inventory/batches?limit=50").unwrap();
        assert!(batches["rows"].is_array());
        assert!(super::empty_offline_get("/api/v1/products/123").is_none());
    }

    #[test]
    fn signed_in_api_copy_is_detected() {
        let value = json!({ "error": { "message": "This action requires a signed-in user." } });
        assert!(super::signed_in_refusal(403, &value));
        assert!(!super::signed_in_refusal(403, &json!({ "error": { "message": "You do not have permission." } })));
    }

    #[test]
    fn tokenless_local_session_reads_expenses_without_a_signed_in_error() {
        let path = std::env::temp_dir().join(format!(
            "axiz-retail-session-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = crate::db::Db::open(&path).expect("database");
        let session = crate::auth::Session {
            user: crate::auth::CashierProfile {
                id: "user-1".into(),
                username: "cashier".into(),
                full_name: "Cashier".into(),
                store_id: Some("store-1".into()),
                role_name: "Manager".into(),
                permissions: vec!["expenses:manage".into()],
                max_discount_bps: None,
                addon_modules: Vec::new(),
                addon_synced_at: 0,
                avatar_url: None,
            },
            mode: "online",
            unlocked_at: 1,
        };
        let listed = super::local_or_copy(
            &db,
            &session,
            "GET",
            "/api/v1/expenses?from=2026-12-01&to=2026-12-26&store_id=store-1",
            None,
        )
        .expect("local expenses");
        assert!(listed["items"].is_array());
        assert!(!listed.to_string().contains("signed-in"));
        let petty = super::local_or_copy(
            &db,
            &session,
            "GET",
            "/api/v1/expenses/petty-cash/store-1",
            None,
        )
        .expect("local petty cash");
        assert_eq!(petty["balance_cents"], 0);
        let _ = std::fs::remove_file(&path);
    }
}
