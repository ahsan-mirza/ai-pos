//! Pass-through to the restaurant API (open orders, floor plan, kitchen display, delivery channels) with the
//! register's own credentials. Paths are whitelisted; errors come back as JSON {status, code, message} so the
//! screens can tell a stale order (409) from being offline.

use std::time::Duration;

use serde_json::{json, Value};

use crate::AppState;

const PREFIXES: [&str; 7] = [
    "/api/v1/orders",
    "/api/v1/dining",
    "/api/v1/kds",
    "/api/v1/channels",
    "/api/v1/sales-orders",
    "/api/v1/price-lists/customers",
    "/api/v1/reservations",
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

fn failure(status: u16, code: &str, message: &str) -> String {
    json!({ "status": status, "code": code, "message": message }).to_string()
}

#[tauri::command]
pub async fn restaurant_request(
    state: tauri::State<'_, AppState>,
    method: String,
    path: String,
    body: Option<Value>,
) -> Result<Value, String> {
    let session = state
        .session()?
        .ok_or_else(|| failure(401, "locked", "Unlock the register first."))?;
    if !safe(&path) {
        return Err(failure(
            400,
            "invalid_path",
            "That restaurant request is not allowed.",
        ));
    }
    let config = state.config.clone();
    let db = state.db.clone();
    let offline_session = session.mode == "offline";
    let user_id = session.user.id.clone();
    let user_name = session.user.full_name.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if offline_session {
            if let Some(local) = local_restaurant(&db, &config.store_id, &user_id, &user_name, &method, &path, body.as_ref())? {
                return Ok(local);
            }
        }
        let client = reqwest::blocking::Client::builder()
            .connect_timeout(Duration::from_secs(2))
            .timeout(Duration::from_secs(8))
            .build()
            .map_err(|err| failure(0, "offline", &err.to_string()))?;
        let url = format!("{}{}", config.api_base_url, path);
        let request = match method.as_str() {
            "GET" => client.get(&url),
            "POST" => client.post(&url).json(&body.clone().unwrap_or_else(|| json!({}))),
            "PATCH" => client.patch(&url).json(&body.clone().unwrap_or_else(|| json!({}))),
            "PUT" => client.put(&url).json(&body.clone().unwrap_or_else(|| json!({}))),
            _ => return Err(failure(400, "invalid_method", "Unsupported method.")),
        };
        let response = match request.headers(config.auth_headers()).send() {
            Ok(response) => response,
            Err(err) => {
                if let Some(local) = local_restaurant(&db, &config.store_id, &user_id, &user_name, &method, &path, body.as_ref())? {
                    return Ok(local);
                }
                return Err(failure(0, "offline", &format!("The server is unreachable: {err}")));
            }
        };
        let status = response.status();
        let value: Value = response.json().unwrap_or(Value::Null);
        if !status.is_success() {
            let code = value["error"]["code"].as_str().unwrap_or("rejected");
            let message = value["error"]["message"]
                .as_str()
                .unwrap_or("The server refused the request.");
            let mut refused =
                serde_json::json!({ "status": status.as_u16(), "code": code, "message": message });
            if let Some(order_id) = value["error"]["details"]["order_id"].as_str() {
                refused["order_id"] = serde_json::json!(order_id);
            }
            return Err(refused.to_string());
        }
        if method == "GET" {
            let _ = crate::api_cache::remember(&db, &path, &value);
            if path.starts_with("/api/v1/dining/floor") {
                let _ = crate::floor_local::apply_server_floor(&db, &config.store_id, &value);
            }
            if path.starts_with("/api/v1/orders?") {
                if let Some(rows) = value.as_array() {
                    let _ = crate::orders_local::remember_list(&db, &config.store_id, rows);
                }
            }
        } else if value.get("id").is_some() && value.get("items").is_some() {
            let _ = crate::orders_local::remember(&db, &value);
        }
        Ok(value)
    })
    .await
    .map_err(|err| failure(0, "offline", &err.to_string()))?
}

fn local_restaurant(
    db: &crate::db::Db,
    store_id: &str,
    user_id: &str,
    user_name: &str,
    method: &str,
    path: &str,
    body: Option<&Value>,
) -> Result<Option<Value>, String> {
    if method == "GET" {
        if path.starts_with("/api/v1/dining/floor") {
            let mut floor = crate::floor_local::current_floor(db, store_id)?;
            crate::orders_local::paint_floor(db, store_id, &mut floor)?;
            return Ok(Some(floor));
        }
        if let Some(local) = crate::orders_local::serve_get(db, path, store_id)? {
            return Ok(Some(local));
        }
        if let Ok(Some(cached)) = crate::api_cache::cached(db, path) {
            return Ok(Some(cached));
        }
        return Ok(Some(json!([])));
    }
    let payload = body.cloned().unwrap_or_else(|| json!({}));
    match crate::orders_local::apply_write(db, store_id, user_id, user_name, method, path, &payload) {
        Ok(Some(order)) => Ok(Some(order)),
        Ok(None) => {
            let _ = crate::api_cache::enqueue(db, method, path, Some(&payload));
            Ok(Some(payload))
        }
        Err(err) if err.starts_with('{') => Err(err),
        Err(err) => Err(failure(409, "offline_order", &err)),
    }
}

#[cfg(test)]
mod tests {
    use super::safe;

    #[test]
    fn only_restaurant_paths_pass() {
        assert!(safe("/api/v1/orders?store_id=abc&status=OPEN"));
        assert!(safe(
            "/api/v1/orders/123e4567-e89b-12d3-a456-426614174000/send"
        ));
        assert!(safe("/api/v1/dining/floor?store_id=x"));
        assert!(safe("/api/v1/reservations?store_id=x"));
        assert!(!safe("/api/v1/users"));
        assert!(!safe("/api/v1/orders/../users"));
        assert!(!safe("/api/v1/ordersx"));
        assert!(safe("/api/v1/sales-orders"));
        assert!(!safe("/api/v1/sales-ordersx"));
    }
}
