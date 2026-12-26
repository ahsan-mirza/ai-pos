//! Last successful API reads, plus writes made while the server is unreachable.
//! The register serves the SQLite copy when the network is down, then replays the outbox on the next sync.

use std::time::Duration;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;

use crate::db::Db;
use crate::sync::DesktopConfig;

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS api_cache (
            path TEXT PRIMARY KEY,
            body TEXT NOT NULL,
            fetched_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS api_outbox (
            id TEXT PRIMARY KEY,
            method TEXT NOT NULL,
            path TEXT NOT NULL,
            body TEXT,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            last_error TEXT
        );
        CREATE INDEX IF NOT EXISTS ix_api_outbox_pending ON api_outbox(status, created_at);
        ",
    )
    .map_err(|err| err.to_string())
}

pub fn new_id() -> String {
    use rand::RngCore;
    let mut bytes = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    format!(
        "{:02x}{:02x}{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
        bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
        bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]
    )
}

pub fn remember(db: &Db, path: &str, body: &Value) -> Result<(), String> {
    let text = serde_json::to_string(body).map_err(|err| err.to_string())?;
    db.read(|conn| {
        conn.execute(
            "INSERT INTO api_cache (path, body, fetched_at) VALUES (?1, ?2, strftime('%s','now'))
             ON CONFLICT(path) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at",
            params![path, text],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

pub fn cached(db: &Db, path: &str) -> Result<Option<Value>, String> {
    db.read(|conn| {
        let raw: Option<String> = conn
            .query_row(
                "SELECT body FROM api_cache WHERE path = ?1",
                params![path],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())?;
        match raw {
            Some(text) => serde_json::from_str(&text)
                .map(Some)
                .map_err(|err| err.to_string()),
            None => Ok(None),
        }
    })
}

/// Paths that start with `prefix`, used when a list was cached under a slightly different query string.
pub fn cached_prefix(db: &Db, prefix: &str) -> Result<Option<Value>, String> {
    db.read(|conn| {
        let raw: Option<String> = conn
            .query_row(
                "SELECT body FROM api_cache WHERE path = ?1 OR path LIKE ?2 ORDER BY fetched_at DESC LIMIT 1",
                params![prefix, format!("{prefix}?%")],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())?;
        match raw {
            Some(text) => serde_json::from_str(&text)
                .map(Some)
                .map_err(|err| err.to_string()),
            None => Ok(None),
        }
    })
}

pub fn enqueue(db: &Db, method: &str, path: &str, body: Option<&Value>) -> Result<(), String> {
    let id = new_id();
    let payload = body.map(|value| value.to_string());
    let now = chrono_now();
    db.read(|conn| {
        conn.execute(
            "INSERT INTO api_outbox (id, method, path, body, created_at, status)
             VALUES (?1, ?2, ?3, ?4, ?5, 'pending')",
            params![id, method, path, payload, now],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

pub fn pending_count(db: &Db) -> Result<i64, String> {
    db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM api_outbox WHERE status = 'pending'",
            [],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())
    })
}

/// Replays writes saved while offline. A network failure leaves the row pending. A server refusal is kept as rejected.
pub fn flush(db: &Db, config: &DesktopConfig, user_token: Option<&str>) -> Result<i64, String> {
    let rows: Vec<(String, String, String, Option<String>)> = db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT id, method, path, body FROM api_outbox WHERE status = 'pending' ORDER BY created_at, id",
            )
            .map_err(|err| err.to_string())?;
        let mapped = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, Option<String>>(3)?,
                ))
            })
            .map_err(|err| err.to_string())?;
        mapped
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(|err| err.to_string())
    })?;
    if rows.is_empty() {
        return Ok(0);
    }
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|err| err.to_string())?;
    let mut sent = 0;
    for (id, method, path, body) in rows {
        let url = format!("{}{}", config.api_base_url, path);
        let parsed = body
            .as_deref()
            .and_then(|text| serde_json::from_str::<Value>(text).ok());
        let request = match method.as_str() {
            "POST" => client.post(&url).json(&parsed.clone().unwrap_or(Value::Null)),
            "PATCH" => client.patch(&url).json(&parsed.clone().unwrap_or(Value::Null)),
            "PUT" => client.put(&url).json(&parsed.clone().unwrap_or(Value::Null)),
            "DELETE" => client.delete(&url),
            _ => continue,
        };
        let request = request.headers(config.auth_headers());
        let request = if let Some(token) = user_token {
            request.header("Authorization", format!("Bearer {token}"))
        } else {
            request
        };
        match request.send() {
            Ok(response) if response.status().is_success() || response.status().as_u16() == 409 => {
                mark(db, &id, "synced", None)?;
                sent += 1;
            }
            Ok(response) if response.status().as_u16() == 403 && path == "/api/v1/payables/suppliers" => {
                let retry = client
                    .post(format!("{}/api/v1/inventory/suppliers", config.api_base_url))
                    .headers(config.auth_headers())
                    .json(&parsed.clone().unwrap_or(Value::Null))
                    .send();
                match retry {
                    Ok(second) if second.status().is_success() || second.status().as_u16() == 409 => {
                        mark(db, &id, "synced", None)?;
                        sent += 1;
                    }
                    Ok(second) if second.status().is_client_error() => {
                        mark(db, &id, "rejected", Some("Server refused the saved supplier."))?;
                    }
                    _ => break,
                }
            }
            Ok(response) if response.status().is_client_error() => {
                let status = response.status().as_u16();
                mark(db, &id, "rejected", Some(&format!("Server refused the saved write ({status}).")))?;
            }
            Ok(_) | Err(_) => break,
        }
    }
    Ok(sent)
}

fn mark(db: &Db, id: &str, status: &str, error: Option<&str>) -> Result<(), String> {
    db.read(|conn| {
        conn.execute(
            "UPDATE api_outbox SET status = ?2, last_error = ?3 WHERE id = ?1",
            params![id, status, error],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

pub fn chrono_now() -> String {
    // SQLite stores the register clock; the API accepts RFC 3339.
    let seconds = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_secs())
        .unwrap_or(0);
    format_unix(seconds)
}

fn format_unix(seconds: u64) -> String {
    // 1970-based UTC without an extra crate. Good enough for queue ordering and statement stamps.
    const DAYS: [u64; 12] = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let mut days = seconds / 86400;
    let rem = seconds % 86400;
    let hour = rem / 3600;
    let minute = (rem % 3600) / 60;
    let second = rem % 60;
    let mut year = 1970u64;
    loop {
        let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
        let len = if leap { 366 } else { 365 };
        if days < len {
            break;
        }
        days -= len;
        year += 1;
    }
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let mut month = 1u64;
    for (index, length) in DAYS.iter().enumerate() {
        let length = if index == 1 && leap { 29 } else { *length };
        if days < length {
            break;
        }
        days -= length;
        month += 1;
    }
    format!(
        "{year:04}-{month:02}-{:02}T{hour:02}:{minute:02}:{second:02}Z",
        days + 1
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Db;

    fn db() -> (Db, std::path::PathBuf) {
        let path = std::env::temp_dir().join(format!("api-cache-{}.sqlite", new_id()));
        (Db::open(&path).unwrap(), path)
    }

    #[test]
    fn remembers_and_returns_a_get() {
        let (db, path) = db();
        remember(&db, "/api/v1/stores", &serde_json::json!([{"id": "s1"}])).unwrap();
        let body = cached(&db, "/api/v1/stores").unwrap().unwrap();
        assert_eq!(body[0]["id"], "s1");
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn queues_an_offline_write() {
        let (db, path) = db();
        enqueue(&db, "POST", "/api/v1/customers", Some(&serde_json::json!({"name": "Nora"}))).unwrap();
        assert_eq!(pending_count(&db).unwrap(), 1);
        let _ = std::fs::remove_file(path);
    }
}
