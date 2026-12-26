//! Local floor plan. Table edits land in SQLite first, then a background worker pushes them.

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};

use crate::api_cache::{chrono_now, new_id};
use crate::db::Db;
use crate::sync::DesktopConfig;

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS floor_tables (
            local_id TEXT PRIMARY KEY,
            server_id TEXT,
            store_id TEXT NOT NULL,
            area_id TEXT NOT NULL,
            label TEXT NOT NULL,
            seats INTEGER NOT NULL DEFAULT 4,
            shape TEXT NOT NULL DEFAULT 'square',
            width INTEGER NOT NULL DEFAULT 2,
            depth INTEGER NOT NULL DEFAULT 2,
            pos_x INTEGER NOT NULL DEFAULT 0,
            pos_y INTEGER NOT NULL DEFAULT 0,
            section TEXT NOT NULL DEFAULT 'Main Hall',
            status TEXT NOT NULL DEFAULT 'available',
            current_order_local_id TEXT,
            is_active INTEGER NOT NULL DEFAULT 1,
            sync_status TEXT NOT NULL DEFAULT 'pending',
            revision INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT
        );
        CREATE INDEX IF NOT EXISTS ix_floor_tables_store ON floor_tables(store_id, deleted_at);
        CREATE TABLE IF NOT EXISTS floor_areas (
            local_id TEXT PRIMARY KEY,
            server_id TEXT,
            store_id TEXT NOT NULL,
            name TEXT NOT NULL,
            position INTEGER NOT NULL DEFAULT 0,
            is_active INTEGER NOT NULL DEFAULT 1,
            sync_status TEXT NOT NULL DEFAULT 'synced',
            revision INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT
        );
        ",
    )
    .map_err(|err| err.to_string())?;
    ensure_revision(conn, "floor_tables")?;
    ensure_revision(conn, "floor_areas")?;
    Ok(())
}

fn ensure_revision(conn: &Connection, table: &str) -> Result<(), String> {
    let exists = conn
        .prepare(&format!("SELECT 1 FROM pragma_table_info('{table}') WHERE name = 'revision'"))
        .and_then(|mut statement| statement.exists([]))
        .map_err(|err| err.to_string())?;
    if !exists {
        conn.execute(
            &format!("ALTER TABLE {table} ADD COLUMN revision INTEGER NOT NULL DEFAULT 1"),
            [],
        )
        .map_err(|err| err.to_string())?;
    }
    Ok(())
}

/// A catalogue pull must not replace a table the till has changed and not yet pushed.
pub fn pending_edit(conn: &Connection, record_id: &str) -> Result<bool, String> {
    let tables: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM floor_tables WHERE (local_id = ?1 OR server_id = ?1) AND sync_status != 'synced'",
            params![record_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    if tables > 0 {
        return Ok(true);
    }
    let areas: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM floor_areas WHERE (local_id = ?1 OR server_id = ?1) AND sync_status != 'synced'",
            params![record_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    Ok(areas > 0)
}

pub fn current_floor(db: &Db, store_id: &str) -> Result<Value, String> {
    absorb_register(db, store_id)?;
    let areas = list_areas(db, store_id)?;
    let tables = list_tables(db, store_id)?;
    let open = crate::orders_local::list_open(db, store_id)?;
    let mut assembled = Vec::new();
    for area in areas {
        let area_id = area.local_id.clone();
        let mut rows = Vec::new();
        for table in tables.iter().filter(|table| table.area_id == area_id) {
            let order = open.iter().find(|row| {
                row.get("table_id").and_then(Value::as_str) == Some(table.local_id.as_str())
                    || row.get("table_id").and_then(Value::as_str) == table.server_id.as_deref()
            });
            let cents = order.map(order_cents).unwrap_or(0);
            let billed = order
                .and_then(|row| row.get("bill_requested_at"))
                .is_some_and(|value| !value.is_null());
            let status = if !table.is_active {
                "free"
            } else if order.is_some() {
                if billed {
                    "bill"
                } else {
                    "seated"
                }
            } else {
                "free"
            };
            rows.push(json!({
                "id": table.server_id.clone().unwrap_or_else(|| table.local_id.clone()),
                "local_id": table.local_id,
                "area_id": table.area_id,
                "label": table.label,
                "seats": table.seats,
                "shape": table.shape,
                "x": table.pos_x,
                "y": table.pos_y,
                "w": table.width,
                "h": table.depth,
                "is_active": table.is_active,
                "revision": table.revision,
                "sync_status": table.sync_status,
                "status": status,
                "order_id": order.and_then(|row| row.get("id").cloned()),
                "order_number": order.and_then(|row| row.get("number").cloned()),
                "covers": order.and_then(|row| row.get("covers").and_then(Value::as_i64)).unwrap_or(0),
                "seated_at": order.and_then(|row| row.get("opened_at").cloned()),
                "open_cents": cents,
                "guest_name": order.and_then(|row| row.get("name").cloned()),
            }));
        }
        assembled.push(json!({
            "id": area.server_id.clone().unwrap_or_else(|| area.local_id.clone()),
            "store_id": store_id,
            "name": area.name,
            "position": area.position,
            "is_active": area.is_active,
            "revision": area.revision,
            "tables": rows,
        }));
    }
    Ok(json!({ "store_id": store_id, "areas": assembled }))
}

pub fn save_table(db: &Db, store_id: &str, input: &Value) -> Result<Value, String> {
    absorb_register(db, store_id)?;
    let label = input
        .get("label")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    if label.is_empty() || label.len() > 16 {
        return Err("Enter a table name of up to 16 characters.".into());
    }
    let seats = input.get("seats").and_then(Value::as_i64).unwrap_or(4).clamp(1, 50);
    let shape = match input.get("shape").and_then(Value::as_str).unwrap_or("square") {
        "round" => "round",
        "rect" | "rectangle" => "rect",
        _ => "square",
    };
    let width = input
        .get("w")
        .or_else(|| input.get("width"))
        .and_then(Value::as_i64)
        .unwrap_or(2)
        .clamp(1, 20);
    let depth = input
        .get("h")
        .or_else(|| input.get("depth"))
        .and_then(Value::as_i64)
        .unwrap_or(2)
        .clamp(1, 20);
    let pos_x = input
        .get("x")
        .or_else(|| input.get("pos_x"))
        .and_then(Value::as_i64)
        .unwrap_or(0)
        .clamp(0, 200);
    let pos_y = input
        .get("y")
        .or_else(|| input.get("pos_y"))
        .and_then(Value::as_i64)
        .unwrap_or(0)
        .clamp(0, 200);
    let is_active = input.get("is_active").and_then(Value::as_bool).unwrap_or(true);
    let requested_id = input
        .get("local_id")
        .or_else(|| input.get("id"))
        .and_then(Value::as_str)
        .filter(|id| !id.is_empty())
        .map(str::to_string);
    let area_id = resolve_area(db, store_id, input)?;
    let now = chrono_now();
    let local_id = db.transaction(|tx| {
        let existing = requested_id
            .as_deref()
            .map(|id| find_table(tx, id))
            .transpose()?
            .flatten();
        if let Some(row) = &existing {
            if row.store_id != store_id {
                return Err("That table belongs to another branch.".into());
            }
        }
        let local_id = existing
            .as_ref()
            .map(|row| row.local_id.clone())
            .unwrap_or_else(|| requested_id.clone().unwrap_or_else(new_id));
        let clash: Option<String> = tx
            .query_row(
                "SELECT local_id FROM floor_tables
                 WHERE store_id = ?1 AND area_id = ?2 AND label = ?3 AND deleted_at IS NULL AND local_id != ?4",
                params![store_id, area_id, label, local_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())?;
        if clash.is_some() {
            return Err(format!("Table {label} already exists in this area."));
        }
        let section = area_name(tx, &area_id)?;
        let operation = if existing.is_some() { "update" } else { "create" };
        let server_id = existing.as_ref().and_then(|row| row.server_id.clone());
        let revision = existing.as_ref().map(|row| row.revision).unwrap_or(1);
        let created_at = existing
            .as_ref()
            .map(|row| row.created_at.clone())
            .unwrap_or_else(|| now.clone());
        tx.execute(
            "INSERT INTO floor_tables (
                local_id, server_id, store_id, area_id, label, seats, shape, width, depth, pos_x, pos_y,
                section, status, is_active, sync_status, revision, created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, 'pending', ?17, ?15, ?16, NULL)
             ON CONFLICT(local_id) DO UPDATE SET
                area_id = excluded.area_id, label = excluded.label, seats = excluded.seats, shape = excluded.shape,
                width = excluded.width, depth = excluded.depth, pos_x = excluded.pos_x, pos_y = excluded.pos_y,
                section = excluded.section, status = excluded.status, is_active = excluded.is_active,
                sync_status = 'pending', updated_at = excluded.updated_at, deleted_at = NULL",
            params![
                local_id,
                server_id,
                store_id,
                area_id,
                label,
                seats,
                shape,
                width,
                depth,
                pos_x,
                pos_y,
                section,
                if is_active { "available" } else { "out_of_service" },
                if is_active { 1 } else { 0 },
                created_at,
                now,
                revision,
            ],
        )
        .map_err(|err| err.to_string())?;
        let payload = table_payload(
            &local_id,
            server_id.as_deref(),
            store_id,
            &area_id,
            &label,
            seats,
            shape,
            width,
            depth,
            pos_x,
            pos_y,
            &section,
            is_active,
            revision,
            &now,
        );
        enqueue(tx, "dining_table", &local_id, operation, &payload, &now)?;
        mirror_table(tx, &payload)?;
        Ok(local_id)
    })?;
    current_floor(db, store_id).map(|floor| json!({ "floor": floor, "local_id": local_id }))
}

pub fn delete_table(db: &Db, store_id: &str, table_id: &str) -> Result<Value, String> {
    absorb_register(db, store_id)?;
    let open = crate::orders_local::list_open(db, store_id)?;
    if open.iter().any(|row| row.get("table_id").and_then(Value::as_str) == Some(table_id)) {
        return Err("Settle or move the open order before deleting this table.".into());
    }
    let now = chrono_now();
    db.transaction(|tx| {
        let Some(row) = find_table(tx, table_id)? else {
            return Err("That table is not on this register.".into());
        };
        if row.store_id != store_id {
            return Err("That table belongs to another branch.".into());
        }
        tx.execute(
            "UPDATE floor_tables SET deleted_at = ?2, sync_status = 'pending', updated_at = ?2, status = 'out_of_service'
             WHERE local_id = ?1",
            params![row.local_id, now],
        )
        .map_err(|err| err.to_string())?;
        let payload = json!({
            "local_id": row.local_id,
            "server_id": row.server_id,
            "store_id": store_id,
            "label": row.label,
        });
        enqueue(tx, "dining_table", &row.local_id, "delete", &payload, &now)?;
        tx.execute(
            "UPDATE register_floor SET operation = 'delete', payload = NULL WHERE record_id = ?1",
            params![row.local_id],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })?;
    current_floor(db, store_id)
}

pub fn label_for(db: &Db, table_id: &str) -> Option<String> {
    db.read(|conn| {
        conn.query_row(
            "SELECT label FROM floor_tables WHERE (local_id = ?1 OR server_id = ?1) AND deleted_at IS NULL",
            params![table_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })
    .ok()
    .flatten()
}

/// Pull the Business Pro floor into SQLite. Unsynced local edits stay until they are pushed.
pub fn apply_server_floor(db: &Db, store_id: &str, floor: &Value) -> Result<(), String> {
    let now = chrono_now();
    let areas = floor.get("areas").and_then(Value::as_array).cloned().unwrap_or_default();
    db.transaction(|tx| {
        let mut seen_tables = Vec::new();
        let mut seen_areas = Vec::new();
        for area in &areas {
            let Some(area_id) = area.get("id").and_then(Value::as_str) else {
                continue;
            };
            seen_areas.push(area_id.to_string());
            let pending = area_pending(tx, area_id)?;
            if !pending {
                tx.execute(
                    "INSERT INTO floor_areas (local_id, server_id, store_id, name, position, is_active, sync_status, revision, created_at, updated_at, deleted_at)
                     VALUES (?1, ?1, ?2, ?3, ?4, ?5, 'synced', ?7, ?6, ?6, NULL)
                     ON CONFLICT(local_id) DO UPDATE SET
                        server_id = excluded.server_id, name = excluded.name, position = excluded.position,
                        is_active = excluded.is_active, revision = excluded.revision, sync_status = 'synced', updated_at = excluded.updated_at, deleted_at = NULL
                     WHERE floor_areas.sync_status = 'synced'",
                    params![
                        area_id,
                        store_id,
                        area.get("name").and_then(Value::as_str).unwrap_or("Main Hall"),
                        area.get("position").and_then(Value::as_i64).unwrap_or(0),
                        if area.get("is_active").and_then(Value::as_bool).unwrap_or(true) { 1 } else { 0 },
                        now,
                        area.get("revision").and_then(Value::as_i64).unwrap_or(1),
                    ],
                )
                .map_err(|err| err.to_string())?;
            }
            for table in area.get("tables").and_then(Value::as_array).into_iter().flatten() {
                let Some(table_id) = table.get("id").and_then(Value::as_str) else {
                    continue;
                };
                seen_tables.push(table_id.to_string());
                if table_pending(tx, table_id)? {
                    continue;
                }
                let shape = match table.get("shape").and_then(Value::as_str).unwrap_or("square") {
                    "round" => "round",
                    "rect" => "rect",
                    _ => "square",
                };
                let active = table.get("is_active").and_then(Value::as_bool).unwrap_or(true);
                tx.execute(
                    "INSERT INTO floor_tables (
                        local_id, server_id, store_id, area_id, label, seats, shape, width, depth, pos_x, pos_y,
                        section, status, is_active, sync_status, revision, created_at, updated_at, deleted_at
                     ) VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, 'synced', ?15, ?14, ?14, NULL)
                     ON CONFLICT(local_id) DO UPDATE SET
                        server_id = excluded.server_id, area_id = excluded.area_id, label = excluded.label,
                        seats = excluded.seats, shape = excluded.shape, width = excluded.width, depth = excluded.depth,
                        pos_x = excluded.pos_x, pos_y = excluded.pos_y, section = excluded.section,
                        status = excluded.status, is_active = excluded.is_active, revision = excluded.revision,
                        sync_status = 'synced', updated_at = excluded.updated_at, deleted_at = NULL
                     WHERE floor_tables.sync_status = 'synced'",
                    params![
                        table_id,
                        store_id,
                        table.get("area_id").and_then(Value::as_str).unwrap_or(area_id),
                        table.get("label").and_then(Value::as_str).unwrap_or(""),
                        table.get("seats").and_then(Value::as_i64).unwrap_or(4),
                        shape,
                        table.get("w").and_then(Value::as_i64).unwrap_or(2),
                        table.get("h").and_then(Value::as_i64).unwrap_or(2),
                        table.get("x").and_then(Value::as_i64).unwrap_or(0),
                        table.get("y").and_then(Value::as_i64).unwrap_or(0),
                        area.get("name").and_then(Value::as_str).unwrap_or("Main Hall"),
                        if active { "available" } else { "out_of_service" },
                        if active { 1 } else { 0 },
                        now,
                        table.get("revision").and_then(Value::as_i64).unwrap_or(1),
                    ],
                )
                .map_err(|err| err.to_string())?;
            }
        }
        retire_missing(tx, store_id, &seen_areas, &seen_tables, &now)?;
        Ok(())
    })
}

#[allow(dead_code)]
pub fn flush(db: &Db, config: &DesktopConfig, user_token: Option<&str>) -> Result<(), String> {
    flush_with(db, config, false, user_token)
}

pub fn flush_with(
    db: &Db,
    config: &DesktopConfig,
    force: bool,
    user_token: Option<&str>,
) -> Result<(), String> {
    let rows = pending_rows(db)?;
    if rows.is_empty() {
        return Ok(());
    }
    let token = user_token.map(str::trim).filter(|value| !value.is_empty());
    let client = reqwest::blocking::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(2))
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|err| err.to_string())?;
    let (rows, superseded) = coalesce_table_updates(rows);
    for (old_id, _) in &superseded {
        mark_queue(db, old_id, "synced", None)?;
    }
    let now = crate::sync_retry::now_secs();
    for mut row in rows {
        if !crate::sync_retry::due(row.attempts, row.last_attempt_at.as_deref(), &row.id, now, force) {
            continue;
        }
        hydrate_row(db, &mut row)?;
        mark_queue(db, &row.id, "syncing", None)?;
        let result = push_row(&client, config, &row, token);
        match result {
            Ok((server_id, revision)) => {
                finish_row(db, &row, server_id.as_deref(), revision)?;
                let local_id = row.payload.get("local_id").and_then(Value::as_str).unwrap_or("");
                for (old_id, old_local) in &superseded {
                    if old_local == local_id {
                        mark_queue(db, old_id, "synced", None)?;
                    }
                }
            }
            Err(PushFail::Offline(reason)) => {
                mark_queue(db, &row.id, "pending", Some(&reason))?;
                bump_attempt(db, &row.id)?;
                return Ok(());
            }
            Err(PushFail::Auth(reason)) => {
                mark_queue(db, &row.id, "pending", Some(&reason))?;
                bump_attempt(db, &row.id)?;
            }
            Err(PushFail::Conflict(reason)) => {
                mark_queue(db, &row.id, "conflict", Some(&reason))?;
                bump_attempt(db, &row.id)?;
                mark_entity_conflict(db, &row)?;
            }
            Err(PushFail::Refused(reason)) => {
                mark_queue(db, &row.id, "needs_attention", Some(&reason))?;
                bump_attempt(db, &row.id)?;
                mark_entity_failed(db, &row)?;
            }
        }
    }
    Ok(())
}

pub fn pull(db: &Db, config: &DesktopConfig) -> Result<(), String> {
    let client = reqwest::blocking::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(2))
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|err| err.to_string())?;
    let url = format!(
        "{}/api/v1/dining/floor?store_id={}",
        config.api_base_url, config.store_id
    );
    let response = client
        .get(url)
        .headers(config.session_headers(None))
        .send()
        .map_err(|err| err.to_string())?;
    if !response.status().is_success() {
        return Ok(());
    }
    let floor: Value = response.json().map_err(|err| err.to_string())?;
    apply_server_floor(db, &config.store_id, &floor)
}

struct AreaRow {
    local_id: String,
    server_id: Option<String>,
    name: String,
    position: i64,
    is_active: bool,
    revision: i64,
}

struct TableRow {
    local_id: String,
    server_id: Option<String>,
    store_id: String,
    area_id: String,
    label: String,
    seats: i64,
    shape: String,
    width: i64,
    depth: i64,
    pos_x: i64,
    pos_y: i64,
    is_active: bool,
    revision: i64,
    sync_status: String,
    created_at: String,
}

struct QueueRow {
    id: String,
    entity_type: String,
    operation: String,
    payload: Value,
    attempts: i64,
    last_attempt_at: Option<String>,
}

enum PushFail {
    Offline(String),
    Auth(String),
    Conflict(String),
    Refused(String),
}

fn signed_in_required(status: u16, body: &str) -> bool {
    status == 403 && body.to_lowercase().contains("requires a signed-in user")
}

fn order_cents(order: &Value) -> i64 {
    if let Some(total) = order.get("open_cents").and_then(Value::as_i64) {
        return total.max(0);
    }
    order
        .get("items")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter(|item| item.get("voided_at").map(Value::is_null).unwrap_or(true))
                .filter(|item| item.get("paid_sale_id").map(Value::is_null).unwrap_or(true))
                .map(|item| {
                    let qty = item.get("quantity").and_then(Value::as_i64).unwrap_or(0);
                    let price = item.get("unit_price_cents").and_then(Value::as_i64).unwrap_or(0);
                    qty.saturating_mul(price)
                })
                .sum()
        })
        .unwrap_or(0)
}

fn absorb_register(db: &Db, store_id: &str) -> Result<(), String> {
    let payloads = db.config_payloads("floor")?;
    if payloads.is_empty() {
        return Ok(());
    }
    let now = chrono_now();
    db.transaction(|tx| {
        for text in &payloads {
            let Ok(value) = serde_json::from_str::<Value>(text) else {
                continue;
            };
            let row_store = value.get("store_id").and_then(Value::as_str).unwrap_or(store_id);
            if !store_id.is_empty() && !row_store.is_empty() && row_store != store_id {
                continue;
            }
            match value.get("kind").and_then(Value::as_str).unwrap_or("") {
                "area" => {
                    let Some(id) = value.get("id").and_then(Value::as_str) else {
                        continue;
                    };
                    if area_pending(tx, id)? {
                        continue;
                    }
                    tx.execute(
                        "INSERT INTO floor_areas (local_id, server_id, store_id, name, position, is_active, sync_status, revision, created_at, updated_at)
                         VALUES (?1, ?1, ?2, ?3, ?4, ?5, 'synced', ?7, ?6, ?6)
                         ON CONFLICT(local_id) DO UPDATE SET
                            name = excluded.name, position = excluded.position, is_active = excluded.is_active,
                            revision = excluded.revision, server_id = excluded.server_id, deleted_at = NULL
                         WHERE floor_areas.sync_status = 'synced'",
                        params![
                            id,
                            store_id,
                            value.get("name").and_then(Value::as_str).unwrap_or("Main Hall"),
                            value.get("position").and_then(Value::as_i64).unwrap_or(0),
                            if value.get("is_active").and_then(Value::as_bool).unwrap_or(true) { 1 } else { 0 },
                            now,
                            value.get("revision").and_then(Value::as_i64).unwrap_or(1),
                        ],
                    )
                    .map_err(|err| err.to_string())?;
                }
                "table" => {
                    let Some(id) = value.get("id").and_then(Value::as_str) else {
                        continue;
                    };
                    if table_pending(tx, id)? {
                        continue;
                    }
                    let shape = match value.get("shape").and_then(Value::as_str).unwrap_or("square") {
                        "round" => "round",
                        "rect" => "rect",
                        _ => "square",
                    };
                    let active = value.get("is_active").and_then(Value::as_bool).unwrap_or(true);
                    tx.execute(
                        "INSERT INTO floor_tables (
                            local_id, server_id, store_id, area_id, label, seats, shape, width, depth, pos_x, pos_y,
                            section, status, is_active, sync_status, revision, created_at, updated_at
                         ) VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'Main Hall', ?11, ?12, 'synced', ?14, ?13, ?13)
                         ON CONFLICT(local_id) DO UPDATE SET
                            area_id = excluded.area_id, label = excluded.label, seats = excluded.seats, shape = excluded.shape,
                            width = excluded.width, depth = excluded.depth, pos_x = excluded.pos_x, pos_y = excluded.pos_y,
                            is_active = excluded.is_active, status = excluded.status, revision = excluded.revision,
                            server_id = excluded.server_id, deleted_at = NULL
                         WHERE floor_tables.sync_status = 'synced'",
                        params![
                            id,
                            store_id,
                            value.get("area_id").and_then(Value::as_str).unwrap_or(""),
                            value.get("label").and_then(Value::as_str).unwrap_or(""),
                            value.get("seats").and_then(Value::as_i64).unwrap_or(4),
                            shape,
                            value.get("w").and_then(Value::as_i64).unwrap_or(2),
                            value.get("h").and_then(Value::as_i64).unwrap_or(2),
                            value.get("x").and_then(Value::as_i64).unwrap_or(0),
                            value.get("y").and_then(Value::as_i64).unwrap_or(0),
                            if active { "available" } else { "out_of_service" },
                            if active { 1 } else { 0 },
                            now,
                            value.get("revision").and_then(Value::as_i64).unwrap_or(1),
                        ],
                    )
                    .map_err(|err| err.to_string())?;
                }
                _ => {}
            }
        }
        Ok(())
    })
}

fn resolve_area(db: &Db, store_id: &str, input: &Value) -> Result<String, String> {
    if let Some(area_id) = input.get("area_id").and_then(Value::as_str).filter(|id| !id.is_empty()) {
        let exists = db.read(|conn| {
            conn.query_row(
                "SELECT local_id FROM floor_areas WHERE (local_id = ?1 OR server_id = ?1) AND deleted_at IS NULL",
                params![area_id],
                |row| row.get::<_, String>(0),
            )
            .optional()
            .map_err(|err| err.to_string())
        })?;
        if let Some(id) = exists {
            return Ok(id);
        }
    }
    let existing = db.read(|conn| {
        conn.query_row(
            "SELECT local_id FROM floor_areas WHERE store_id = ?1 AND deleted_at IS NULL ORDER BY position, name LIMIT 1",
            params![store_id],
            |row| row.get::<_, String>(0),
        )
        .optional()
        .map_err(|err| err.to_string())
    })?;
    if let Some(id) = existing {
        return Ok(id);
    }
    let local_id = new_id();
    let now = chrono_now();
    let name = input
        .get("section")
        .and_then(Value::as_str)
        .filter(|name| !name.trim().is_empty())
        .unwrap_or("Main Hall");
    db.transaction(|tx| {
        tx.execute(
            "INSERT INTO floor_areas (local_id, server_id, store_id, name, position, is_active, sync_status, revision, created_at, updated_at)
             VALUES (?1, NULL, ?2, ?3, 0, 1, 'pending', 1, ?4, ?4)",
            params![local_id, store_id, name, now],
        )
        .map_err(|err| err.to_string())?;
        let payload = json!({
            "local_id": local_id,
            "id": local_id,
            "store_id": store_id,
            "name": name,
            "position": 0,
            "is_active": true,
            "revision": 1,
        });
        enqueue(tx, "dining_area", &local_id, "create", &payload, &now)?;
        mirror_area(tx, &payload)?;
        Ok(())
    })?;
    Ok(local_id)
}

fn list_areas(db: &Db, store_id: &str) -> Result<Vec<AreaRow>, String> {
    db.read(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT local_id, server_id, name, position, is_active, revision FROM floor_areas
                 WHERE store_id = ?1 AND deleted_at IS NULL AND is_active = 1 ORDER BY position, name",
            )
            .map_err(|err| err.to_string())?;
        let rows = stmt
            .query_map(params![store_id], |row| {
                Ok(AreaRow {
                    local_id: row.get(0)?,
                    server_id: row.get(1)?,
                    name: row.get(2)?,
                    position: row.get(3)?,
                    is_active: row.get::<_, i64>(4)? == 1,
                    revision: row.get(5)?,
                })
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|err| err.to_string())
    })
}

fn list_tables(db: &Db, store_id: &str) -> Result<Vec<TableRow>, String> {
    db.read(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT local_id, server_id, store_id, area_id, label, seats, shape, width, depth, pos_x, pos_y, is_active, revision, sync_status, created_at
                 FROM floor_tables WHERE store_id = ?1 AND deleted_at IS NULL ORDER BY label",
            )
            .map_err(|err| err.to_string())?;
        let rows = stmt
            .query_map(params![store_id], |row| {
                Ok(TableRow {
                    local_id: row.get(0)?,
                    server_id: row.get(1)?,
                    store_id: row.get(2)?,
                    area_id: row.get(3)?,
                    label: row.get(4)?,
                    seats: row.get(5)?,
                    shape: row.get(6)?,
                    width: row.get(7)?,
                    depth: row.get(8)?,
                    pos_x: row.get(9)?,
                    pos_y: row.get(10)?,
                    is_active: row.get::<_, i64>(11)? == 1,
                    revision: row.get(12)?,
                    sync_status: row.get(13)?,
                    created_at: row.get(14)?,
                })
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|err| err.to_string())
    })
}

fn find_table(tx: &rusqlite::Transaction<'_>, table_id: &str) -> Result<Option<TableRow>, String> {
    tx.query_row(
        "SELECT local_id, server_id, store_id, area_id, label, seats, shape, width, depth, pos_x, pos_y, is_active, revision, sync_status, created_at
         FROM floor_tables WHERE (local_id = ?1 OR server_id = ?1) AND deleted_at IS NULL",
        params![table_id],
        |row| {
            Ok(TableRow {
                local_id: row.get(0)?,
                server_id: row.get(1)?,
                store_id: row.get(2)?,
                area_id: row.get(3)?,
                label: row.get(4)?,
                seats: row.get(5)?,
                shape: row.get(6)?,
                width: row.get(7)?,
                depth: row.get(8)?,
                pos_x: row.get(9)?,
                pos_y: row.get(10)?,
                is_active: row.get::<_, i64>(11)? == 1,
                revision: row.get(12)?,
                sync_status: row.get(13)?,
                created_at: row.get(14)?,
            })
        },
    )
    .optional()
    .map_err(|err| err.to_string())
}

fn area_name(tx: &rusqlite::Transaction<'_>, area_id: &str) -> Result<String, String> {
    tx.query_row(
        "SELECT name FROM floor_areas WHERE local_id = ?1 OR server_id = ?1",
        params![area_id],
        |row| row.get(0),
    )
    .optional()
    .map_err(|err| err.to_string())
    .map(|name| name.unwrap_or_else(|| "Main Hall".into()))
}

fn table_pending(tx: &rusqlite::Transaction<'_>, table_id: &str) -> Result<bool, String> {
    let count: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM floor_tables WHERE (local_id = ?1 OR server_id = ?1) AND sync_status != 'synced'",
            params![table_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    Ok(count > 0)
}

fn area_pending(tx: &rusqlite::Transaction<'_>, area_id: &str) -> Result<bool, String> {
    let count: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM floor_areas WHERE (local_id = ?1 OR server_id = ?1) AND sync_status != 'synced'",
            params![area_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    Ok(count > 0)
}

fn enqueue(
    tx: &rusqlite::Transaction<'_>,
    entity_type: &str,
    local_id: &str,
    operation: &str,
    payload: &Value,
    now: &str,
) -> Result<(), String> {
    let id = new_id();
    let encoded = serde_json::to_string(payload).map_err(|err| err.to_string())?;
    tx.execute(
        "INSERT INTO sync_queue (id, batch_id, idempotency_key, entity_type, operation, payload, occurred_at, status, attempts, created_at)
         VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, 'pending', 0, ?6)",
        params![id, format!("{entity_type}:{local_id}:{id}"), entity_type, operation, encoded, now],
    )
    .map_err(|err| err.to_string())?;
    let _ = local_id;
    Ok(())
}

fn table_payload(
    local_id: &str,
    server_id: Option<&str>,
    store_id: &str,
    area_id: &str,
    label: &str,
    seats: i64,
    shape: &str,
    width: i64,
    depth: i64,
    pos_x: i64,
    pos_y: i64,
    section: &str,
    is_active: bool,
    revision: i64,
    updated_at: &str,
) -> Value {
    json!({
        "local_id": local_id,
        "server_id": server_id,
        "id": server_id.unwrap_or(local_id),
        "store_id": store_id,
        "area_id": area_id,
        "label": label,
        "seats": seats,
        "shape": shape,
        "w": width,
        "h": depth,
        "width": width,
        "depth": depth,
        "x": pos_x,
        "y": pos_y,
        "pos_x": pos_x,
        "pos_y": pos_y,
        "section": section,
        "is_active": is_active,
        "revision": revision,
        "status": if is_active { "available" } else { "out_of_service" },
        "updated_at": updated_at,
        "kind": "table",
    })
}

fn mirror_table(tx: &rusqlite::Transaction<'_>, payload: &Value) -> Result<(), String> {
    let id = payload.get("local_id").and_then(Value::as_str).unwrap_or("");
    let text = serde_json::to_string(payload).map_err(|err| err.to_string())?;
    tx.execute(
        "INSERT INTO register_floor (record_id, operation, payload, seq) VALUES (?1, 'upsert', ?2, 0)
         ON CONFLICT(record_id) DO UPDATE SET operation = 'upsert', payload = excluded.payload",
        params![id, text],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn mirror_area(tx: &rusqlite::Transaction<'_>, payload: &Value) -> Result<(), String> {
    let id = payload.get("local_id").and_then(Value::as_str).unwrap_or("");
    let body = json!({
        "id": id,
        "kind": "area",
        "store_id": payload.get("store_id").cloned().unwrap_or(Value::Null),
        "name": payload.get("name").cloned().unwrap_or(json!("Main Hall")),
        "position": payload.get("position").cloned().unwrap_or(json!(0)),
        "is_active": true,
    });
    let text = serde_json::to_string(&body).map_err(|err| err.to_string())?;
    tx.execute(
        "INSERT INTO register_floor (record_id, operation, payload, seq) VALUES (?1, 'upsert', ?2, 0)
         ON CONFLICT(record_id) DO UPDATE SET operation = 'upsert', payload = excluded.payload",
        params![id, text],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn retire_missing(
    tx: &rusqlite::Transaction<'_>,
    store_id: &str,
    seen_areas: &[String],
    seen_tables: &[String],
    now: &str,
) -> Result<(), String> {
    let mut stmt = tx
        .prepare("SELECT local_id, server_id FROM floor_tables WHERE store_id = ?1 AND deleted_at IS NULL AND sync_status = 'synced'")
        .map_err(|err| err.to_string())?;
    let rows = stmt
        .query_map(params![store_id], |row| Ok((row.get::<_, String>(0)?, row.get::<_, Option<String>>(1)?)))
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(stmt);
    for (local_id, server_id) in rows {
        let known = seen_tables.iter().any(|id| id == &local_id || server_id.as_deref() == Some(id.as_str()));
        if !known {
            tx.execute(
                "UPDATE floor_tables SET deleted_at = ?2, updated_at = ?2 WHERE local_id = ?1 AND sync_status = 'synced'",
                params![local_id, now],
            )
            .map_err(|err| err.to_string())?;
        }
    }
    let mut stmt = tx
        .prepare("SELECT local_id, server_id FROM floor_areas WHERE store_id = ?1 AND deleted_at IS NULL AND sync_status = 'synced'")
        .map_err(|err| err.to_string())?;
    let rows = stmt
        .query_map(params![store_id], |row| Ok((row.get::<_, String>(0)?, row.get::<_, Option<String>>(1)?)))
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(stmt);
    for (local_id, server_id) in rows {
        let known = seen_areas.iter().any(|id| id == &local_id || server_id.as_deref() == Some(id.as_str()));
        if !known {
            tx.execute(
                "UPDATE floor_areas SET deleted_at = ?2, updated_at = ?2 WHERE local_id = ?1 AND sync_status = 'synced'",
                params![local_id, now],
            )
            .map_err(|err| err.to_string())?;
        }
    }
    Ok(())
}

fn pending_rows(db: &Db) -> Result<Vec<QueueRow>, String> {
    db.promote_exhausted()?;
    db.read(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT id, entity_type, operation, payload, attempts, last_attempt_at FROM sync_queue
                 WHERE status IN ('pending', 'failed') AND entity_type IN ('dining_table', 'dining_area')
                 ORDER BY rowid",
            )
            .map_err(|err| err.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                let payload: String = row.get(3)?;
                Ok(QueueRow {
                    id: row.get(0)?,
                    entity_type: row.get(1)?,
                    operation: row.get(2)?,
                    payload: serde_json::from_str(&payload).unwrap_or(Value::Null),
                    attempts: row.get(4)?,
                    last_attempt_at: row.get(5)?,
                })
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|err| err.to_string())
    })
}

fn push_row(
    client: &reqwest::blocking::Client,
    config: &DesktopConfig,
    row: &QueueRow,
    user_token: Option<&str>,
) -> Result<(Option<String>, Option<i64>), PushFail> {
    let base = &config.api_base_url;
    let (method, path, body) = if row.entity_type == "dining_area" {
        let id = row.payload.get("server_id").and_then(Value::as_str).or_else(|| row.payload.get("local_id").and_then(Value::as_str)).unwrap_or("");
        if row.operation == "create" {
            ("POST", "/api/v1/dining/areas".to_string(), Some(area_body(&row.payload)))
        } else {
            ("PUT", format!("/api/v1/dining/areas/{id}"), Some(area_body(&row.payload)))
        }
    } else if row.operation == "delete" {
        let id = row
            .payload
            .get("server_id")
            .and_then(Value::as_str)
            .filter(|id| !id.is_empty())
            .or_else(|| row.payload.get("local_id").and_then(Value::as_str))
            .unwrap_or("");
        ("DELETE", format!("/api/v1/dining/tables/{id}"), None)
    } else {
        let server_id = row.payload.get("server_id").and_then(Value::as_str).filter(|id| !id.is_empty());
        if row.operation == "create" || server_id.is_none() {
            ("POST", "/api/v1/dining/tables".to_string(), Some(table_body(&row.payload)))
        } else {
            ("PUT", format!("/api/v1/dining/tables/{}", server_id.unwrap_or("")), Some(table_body(&row.payload)))
        }
    };
    let url = format!("{base}{path}");
    let request = match method {
        "POST" => client.post(&url).json(&body.unwrap_or(Value::Null)),
        "PUT" => client.put(&url).json(&body.unwrap_or(Value::Null)),
        _ => client.delete(&url),
    };
    let request = request.headers(config.session_headers(user_token));
    let response = request
        .send()
        .map_err(|err| PushFail::Offline(err.to_string()))?;
    let status = response.status().as_u16();
    if status == 404 && row.operation == "delete" {
        return Ok((None, None));
    }
    if !(200..300).contains(&status) {
        let text = response.text().unwrap_or_default();
        let reason = queue_reason(status, &text);
        if status >= 500 || status == 0 {
            return Err(PushFail::Offline(reason));
        }
        if signed_in_required(status, &text) || signed_in_required(status, &reason) {
            return Err(PushFail::Auth(reason));
        }
        if status == 409 && row.operation != "delete" {
            return Err(PushFail::Conflict(reason));
        }
        return Err(PushFail::Refused(reason));
    }
    if row.operation == "delete" {
        return Ok((None, None));
    }
    let floor: Value = response.json().unwrap_or(Value::Null);
    Ok((find_server_id(&floor, &row.payload), find_revision(&floor, &row.payload)))
}

fn queue_reason(status: u16, detail: &str) -> String {
    crate::sync::readable_api_error(status, detail, "The server refused this floor change.")
}

fn area_body(payload: &Value) -> Value {
    json!({
        "id": payload.get("local_id").cloned().unwrap_or(Value::Null),
        "store_id": payload.get("store_id").cloned().unwrap_or(Value::Null),
        "name": payload.get("name").cloned().unwrap_or(json!("Main Hall")),
        "position": payload.get("position").cloned().unwrap_or(json!(0)),
        "is_active": payload.get("is_active").cloned().unwrap_or(json!(true)),
        "revision": json_i64(payload, "revision", 1),
    })
}

fn table_body(payload: &Value) -> Value {
    json!({
        "id": payload.get("local_id").cloned().unwrap_or(Value::Null),
        "area_id": payload.get("area_id").cloned().unwrap_or(Value::Null),
        "label": payload.get("label").cloned().unwrap_or(json!("")),
        "seats": json_i64(payload, "seats", 4),
        "shape": payload.get("shape").cloned().unwrap_or(json!("square")),
        "x": json_i64(payload, "x", 0),
        "y": json_i64(payload, "y", 0),
        "w": json_i64(payload, "w", 2),
        "h": json_i64(payload, "h", 2),
        "is_active": payload.get("is_active").cloned().unwrap_or(json!(true)),
        "revision": json_i64(payload, "revision", 1),
    })
}

fn json_i64(payload: &Value, key: &str, fallback: i64) -> Value {
    match payload.get(key) {
        Some(Value::Number(number)) => json!(number.as_i64().unwrap_or(fallback)),
        Some(Value::String(text)) => json!(text.parse::<i64>().unwrap_or(fallback)),
        _ => json!(fallback),
    }
}

fn coalesce_table_updates(rows: Vec<QueueRow>) -> (Vec<QueueRow>, Vec<(String, String)>) {
    let mut latest: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    for (index, row) in rows.iter().enumerate() {
        if row.entity_type == "dining_table" && row.operation == "update" {
            if let Some(local_id) = row.payload.get("local_id").and_then(Value::as_str) {
                latest.insert(local_id.to_string(), index);
            }
        }
    }
    let mut send = Vec::new();
    let mut superseded = Vec::new();
    for (index, row) in rows.into_iter().enumerate() {
        if row.entity_type == "dining_table" && row.operation == "update" {
            if let Some(local_id) = row.payload.get("local_id").and_then(Value::as_str) {
                if latest.get(local_id) != Some(&index) {
                    superseded.push((row.id.clone(), local_id.to_string()));
                    continue;
                }
            }
        }
        send.push(row);
    }
    (send, superseded)
}

fn hydrate_row(db: &Db, row: &mut QueueRow) -> Result<(), String> {
    if row.entity_type != "dining_table" {
        return Ok(());
    }
    let local_id = row
        .payload
        .get("local_id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if local_id.is_empty() {
        row.payload["revision"] = json_i64(&row.payload, "revision", 1);
        return Ok(());
    }
    let loaded = db.read(|conn| {
        conn.query_row(
            "SELECT local_id, server_id, store_id, area_id, label, seats, shape, width, depth, pos_x, pos_y, is_active, revision, section, updated_at
             FROM floor_tables WHERE local_id = ?1 AND deleted_at IS NULL",
            params![local_id],
            |item| {
                Ok((
                    item.get::<_, String>(0)?,
                    item.get::<_, Option<String>>(1)?,
                    item.get::<_, String>(2)?,
                    item.get::<_, String>(3)?,
                    item.get::<_, String>(4)?,
                    item.get::<_, i64>(5)?,
                    item.get::<_, String>(6)?,
                    item.get::<_, i64>(7)?,
                    item.get::<_, i64>(8)?,
                    item.get::<_, i64>(9)?,
                    item.get::<_, i64>(10)?,
                    item.get::<_, i64>(11)? == 1,
                    item.get::<_, i64>(12)?,
                    item.get::<_, String>(13)?,
                    item.get::<_, String>(14)?,
                ))
            },
        )
        .optional()
        .map_err(|err| err.to_string())
    })?;
    if let Some((
        local_id,
        server_id,
        store_id,
        area_id,
        label,
        seats,
        shape,
        width,
        depth,
        pos_x,
        pos_y,
        is_active,
        revision,
        section,
        updated_at,
    )) = loaded
    {
        row.payload = table_payload(
            &local_id,
            server_id.as_deref(),
            &store_id,
            &area_id,
            &label,
            seats,
            &shape,
            width,
            depth,
            pos_x,
            pos_y,
            &section,
            is_active,
            revision,
            &updated_at,
        );
    } else {
        row.payload["revision"] = json_i64(&row.payload, "revision", 1);
    }
    Ok(())
}

fn find_server_id(floor: &Value, payload: &Value) -> Option<String> {
    let local_id = payload.get("local_id").and_then(Value::as_str).unwrap_or("");
    let label = payload.get("label").and_then(Value::as_str).unwrap_or("");
    let name = payload.get("name").and_then(Value::as_str).unwrap_or("");
    for area in floor.get("areas").and_then(Value::as_array).into_iter().flatten() {
        if !name.is_empty() && area.get("name").and_then(Value::as_str) == Some(name) {
            if let Some(id) = area.get("id").and_then(Value::as_str) {
                if payload.get("kind").is_none() || payload.get("label").is_none() {
                    return Some(id.to_string());
                }
            }
        }
        for table in area.get("tables").and_then(Value::as_array).into_iter().flatten() {
            let id = table.get("id").and_then(Value::as_str).unwrap_or("");
            if id == local_id || (!label.is_empty() && table.get("label").and_then(Value::as_str) == Some(label)) {
                return Some(id.to_string());
            }
        }
    }
    if local_id.is_empty() {
        None
    } else {
        Some(local_id.to_string())
    }
}

fn find_revision(floor: &Value, payload: &Value) -> Option<i64> {
    let local_id = payload.get("local_id").and_then(Value::as_str).unwrap_or("");
    let label = payload.get("label").and_then(Value::as_str).unwrap_or("");
    let name = payload.get("name").and_then(Value::as_str).unwrap_or("");
    for area in floor.get("areas").and_then(Value::as_array).into_iter().flatten() {
        if payload.get("kind").and_then(Value::as_str) == Some("area")
            || (payload.get("label").is_none() && !name.is_empty() && area.get("name").and_then(Value::as_str) == Some(name))
        {
            if area.get("id").and_then(Value::as_str) == Some(local_id)
                || (!name.is_empty() && area.get("name").and_then(Value::as_str) == Some(name))
            {
                return area.get("revision").and_then(Value::as_i64);
            }
        }
        for table in area.get("tables").and_then(Value::as_array).into_iter().flatten() {
            let id = table.get("id").and_then(Value::as_str).unwrap_or("");
            if id == local_id || (!label.is_empty() && table.get("label").and_then(Value::as_str) == Some(label)) {
                return table.get("revision").and_then(Value::as_i64);
            }
        }
    }
    None
}

fn finish_row(db: &Db, row: &QueueRow, server_id: Option<&str>, revision: Option<i64>) -> Result<(), String> {
    let local_id = row.payload.get("local_id").and_then(Value::as_str).unwrap_or("");
    db.transaction(|tx| {
        tx.execute(
            "UPDATE sync_queue SET status = 'synced', last_error = NULL WHERE id = ?1",
            params![row.id],
        )
        .map_err(|err| err.to_string())?;
        if row.entity_type == "dining_area" {
            tx.execute(
                "UPDATE floor_areas SET server_id = COALESCE(?2, server_id, local_id), revision = COALESCE(?3, revision), sync_status = 'synced' WHERE local_id = ?1",
                params![local_id, server_id, revision],
            )
            .map_err(|err| err.to_string())?;
        } else if row.operation == "delete" {
            tx.execute(
                "UPDATE floor_tables SET sync_status = 'synced' WHERE local_id = ?1",
                params![local_id],
            )
            .map_err(|err| err.to_string())?;
        } else {
            tx.execute(
                "UPDATE floor_tables SET server_id = COALESCE(?2, server_id, local_id), revision = COALESCE(?3, revision), sync_status = 'synced' WHERE local_id = ?1",
                params![local_id, server_id, revision],
            )
            .map_err(|err| err.to_string())?;
        }
        Ok(())
    })
}

fn mark_queue(db: &Db, id: &str, status: &str, error: Option<&str>) -> Result<(), String> {
    db.read(|conn| {
        conn.execute(
            "UPDATE sync_queue SET status = ?2, last_error = ?3, last_attempt_at = ?4 WHERE id = ?1",
            params![id, status, error, chrono_now()],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

fn bump_attempt(db: &Db, id: &str) -> Result<(), String> {
    db.read(|conn| {
        conn.execute(
            "UPDATE sync_queue SET attempts = attempts + 1, last_attempt_at = ?2 WHERE id = ?1",
            params![id, chrono_now()],
        )
        .map_err(|err| err.to_string())?;
        conn.execute(
            "UPDATE sync_queue SET status = 'needs_attention'
             WHERE id = ?1 AND status IN ('pending', 'failed', 'syncing') AND attempts >= ?2",
            params![id, crate::sync_retry::ATTENTION_AFTER],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })
}

fn mark_entity_failed(db: &Db, row: &QueueRow) -> Result<(), String> {
    mark_entity_status(db, row, "failed")
}

fn mark_entity_conflict(db: &Db, row: &QueueRow) -> Result<(), String> {
    mark_entity_status(db, row, "conflict")
}

fn mark_entity_status(db: &Db, row: &QueueRow, status: &str) -> Result<(), String> {
    let local_id = row.payload.get("local_id").and_then(Value::as_str).unwrap_or("");
    db.read(|conn| {
        let sql = if row.entity_type == "dining_area" {
            "UPDATE floor_areas SET sync_status = ?2 WHERE local_id = ?1"
        } else {
            "UPDATE floor_tables SET sync_status = ?2 WHERE local_id = ?1"
        };
        conn.execute(sql, params![local_id, status]).map_err(|err| err.to_string())?;
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Db;

    #[test]
    fn saving_a_table_stays_local_and_queues_the_change() {
        let path = std::env::temp_dir().join(format!("floor-local-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        let saved = save_table(
            &db,
            "store-1",
            &json!({"label": "T-13", "seats": 4, "shape": "square", "x": 3, "y": 1}),
        )
        .unwrap();
        let floor = saved.get("floor").cloned().unwrap();
        let tables = floor["areas"][0]["tables"].as_array().unwrap();
        assert_eq!(tables.len(), 1);
        assert_eq!(tables[0]["label"], "T-13");
        assert_eq!(tables[0]["open_cents"], 0);
        assert_eq!(tables[0]["status"], "free");
        let pending: i64 = db
            .read(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'dining_table' AND status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(pending, 1);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn an_open_order_paints_a_finite_bill_total() {
        let path = std::env::temp_dir().join(format!("floor-bill-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        let saved = save_table(&db, "store-1", &json!({"label": "T1", "seats": 2})).unwrap();
        let table_id = saved["floor"]["areas"][0]["tables"][0]["id"].as_str().unwrap().to_string();
        crate::orders_local::apply_write(
            &db,
            "store-1",
            "user-1",
            "Aftab",
            "POST",
            "/api/v1/orders",
            &json!({
                "id": "11111111-1111-4111-8111-111111111111",
                "service_type": "DINE_IN",
                "store_id": "store-1",
                "table_id": table_id,
                "items": [{
                    "id": "22222222-2222-4222-8222-222222222222",
                    "product_id": "33333333-3333-4333-8333-333333333333",
                    "quantity": 2,
                    "unit_price_cents": 600
                }]
            }),
        )
        .unwrap();
        let floor = current_floor(&db, "store-1").unwrap();
        let table = &floor["areas"][0]["tables"][0];
        assert_eq!(table["status"], "seated");
        assert_eq!(table["open_cents"], 1200);
        let _ = std::fs::remove_file(path);
    }

    fn server_floor(table_id: &str, area_id: &str, seats: i64, revision: i64) -> Value {
        json!({
            "store_id": "store-1",
            "areas": [{
                "id": area_id,
                "store_id": "store-1",
                "name": "Main Hall",
                "position": 0,
                "is_active": true,
                "revision": 1,
                "tables": [{
                    "id": table_id,
                    "area_id": area_id,
                    "label": "T-13",
                    "seats": seats,
                    "shape": "square",
                    "x": 3,
                    "y": 1,
                    "w": 2,
                    "h": 2,
                    "is_active": true,
                    "revision": revision
                }]
            }]
        })
    }

    #[test]
    fn pull_does_not_overwrite_a_pending_or_conflict_table() {
        let path = std::env::temp_dir().join(format!("floor-pull-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        let saved = save_table(
            &db,
            "store-1",
            &json!({"label": "T-13", "seats": 4, "shape": "square", "x": 3, "y": 1}),
        )
        .unwrap();
        let table_id = saved["local_id"].as_str().unwrap().to_string();
        let area_id = saved["floor"]["areas"][0]["id"].as_str().unwrap().to_string();
        apply_server_floor(&db, "store-1", &server_floor(&table_id, &area_id, 8, 4)).unwrap();
        let pending = current_floor(&db, "store-1").unwrap();
        assert_eq!(pending["areas"][0]["tables"][0]["seats"], 4);
        assert_eq!(pending["areas"][0]["tables"][0]["sync_status"], "pending");

        db.read(|conn| {
            conn.execute(
                "UPDATE floor_tables SET sync_status = 'conflict' WHERE local_id = ?1",
                params![table_id],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        apply_server_floor(&db, "store-1", &server_floor(&table_id, &area_id, 8, 4)).unwrap();
        let conflicted = current_floor(&db, "store-1").unwrap();
        assert_eq!(conflicted["areas"][0]["tables"][0]["seats"], 4);
        assert_eq!(conflicted["areas"][0]["tables"][0]["sync_status"], "conflict");
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn a_stale_floor_push_keeps_the_local_layout_as_conflict() {
        let path = std::env::temp_dir().join(format!("floor-conflict-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        let saved = save_table(&db, "store-1", &json!({"label": "T-13", "seats": 4})).unwrap();
        let table_id = saved["local_id"].as_str().unwrap().to_string();
        let row = QueueRow {
            id: "queue-1".into(),
            entity_type: "dining_table".into(),
            operation: "update".into(),
            payload: json!({"local_id": table_id}),
            attempts: 0,
            last_attempt_at: None,
        };
        mark_entity_conflict(&db, &row).unwrap();
        let floor = current_floor(&db, "store-1").unwrap();
        assert_eq!(floor["areas"][0]["tables"][0]["label"], "T-13");
        assert_eq!(floor["areas"][0]["tables"][0]["seats"], 4);
        assert_eq!(floor["areas"][0]["tables"][0]["sync_status"], "conflict");
        let pending: i64 = db
            .read(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'dining_table' AND status IN ('pending', 'failed')",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(pending, 1);
        let _ = std::fs::remove_file(path);
    }

    fn test_config(base: &str) -> DesktopConfig {
        DesktopConfig {
            api_base_url: base.into(),
            api_key: "device-key".into(),
            device_id: "till-a".into(),
            store_id: "store-1".into(),
            tenant_domain: String::new(),
            tenant_slug: String::new(),
        }
    }

    fn cashier() -> crate::auth::CashierProfile {
        crate::auth::CashierProfile {
            id: "user-1".into(),
            username: "cashier".into(),
            full_name: "Cashier".into(),
            store_id: Some("store-1".into()),
            role_name: "Cashier".into(),
            permissions: vec!["pos:access".into()],
            max_discount_bps: None,
            addon_modules: Vec::new(),
            addon_synced_at: 0,
            avatar_url: None,
        }
    }

    fn pending_floor(db: &Db) -> i64 {
        db.read(|conn| {
            conn.query_row(
                "SELECT COUNT(*) FROM sync_queue WHERE entity_type IN ('dining_table', 'dining_area') AND status = 'pending'",
                [],
                |row| row.get(0),
            )
            .map_err(|err| err.to_string())
        })
        .unwrap()
    }

    fn last_floor_error(db: &Db) -> Option<String> {
        db.read(|conn| {
            conn.query_row(
                "SELECT last_error FROM sync_queue
                 WHERE entity_type IN ('dining_table', 'dining_area') AND last_error IS NOT NULL
                 LIMIT 1",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())
        })
        .unwrap()
        .flatten()
    }

    fn wake_listener(addr: std::net::SocketAddr) {
        let _ = std::net::TcpStream::connect(addr);
    }

    fn read_http(stream: &mut std::net::TcpStream) -> String {
        use std::io::Read;
        let mut buf = Vec::new();
        let mut chunk = [0u8; 1024];
        stream.set_read_timeout(Some(std::time::Duration::from_secs(2))).ok();
        loop {
            match stream.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    buf.extend_from_slice(&chunk[..n]);
                    if let Some(header_end) = buf.windows(4).position(|window| window == b"\r\n\r\n") {
                        let headers = String::from_utf8_lossy(&buf[..header_end]).to_string();
                        let length = headers
                            .lines()
                            .find_map(|line| line.split_once(':').filter(|(name, _)| name.eq_ignore_ascii_case("content-length")))
                            .and_then(|(_, value)| value.trim().parse::<usize>().ok())
                            .unwrap_or(0);
                        if buf.len() >= header_end + 4 + length {
                            break;
                        }
                    }
                }
                Err(_) => break,
            }
        }
        String::from_utf8_lossy(&buf).into_owned()
    }

    #[test]
    fn a_null_revision_is_sent_as_an_integer() {
        let body = table_body(&json!({"local_id": "t1", "area_id": "a1", "label": "T1", "revision": null}));
        assert_eq!(body["revision"], json!(1));
        let coalesced = coalesce_table_updates(vec![
            QueueRow {
                id: "old".into(),
                entity_type: "dining_table".into(),
                operation: "update".into(),
                payload: json!({"local_id": "t2", "seats": 5}),
                attempts: 0,
                last_attempt_at: None,
            },
            QueueRow {
                id: "new".into(),
                entity_type: "dining_table".into(),
                operation: "update".into(),
                payload: json!({"local_id": "t2", "seats": 4}),
                attempts: 0,
                last_attempt_at: None,
            },
        ]);
        assert_eq!(coalesced.0.len(), 1);
        assert_eq!(coalesced.0[0].id, "new");
        assert_eq!(coalesced.1, vec![("old".into(), "t2".into())]);
    }

    #[test]
    fn table_flush_without_a_token_still_sends_with_the_device_key() {
        use std::io::Write;
        use std::net::TcpListener;
        use std::sync::{Arc, Mutex};

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let seen = Arc::new(Mutex::new(Vec::<String>::new()));
        let captured = seen.clone();
        let server = std::thread::spawn(move || {
            for _ in 0..4 {
                let Ok((mut stream, _)) = listener.accept() else {
                    break;
                };
                let request = read_http(&mut stream);
                if request.is_empty() {
                    break;
                }
                captured.lock().unwrap().push(request);
                let body = r#"{"store_id":"store-1","areas":[]}"#;
                let response = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });
        let path = std::env::temp_dir().join(format!("floor-auth-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.save_register_session(&cashier(), "online", crate::auth::now_secs(), None)
            .unwrap();
        save_table(&db, "store-1", &json!({"label": "T-13", "seats": 4})).unwrap();
        flush_with(&db, &test_config(&format!("http://{addr}")), true, None).unwrap();
        wake_listener(addr);
        let _ = server.join();
        let requests = seen.lock().unwrap().clone();
        assert!(!requests.is_empty());
        assert!(requests.iter().all(|request| request.to_lowercase().contains("x-terminal-token: device-key")));
        assert!(requests.iter().all(|request| !request.to_lowercase().contains("authorization:")));
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn table_flush_with_a_token_sends_authorization() {
        use std::io::Write;
        use std::net::TcpListener;
        use std::sync::{Arc, Mutex};

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let seen = Arc::new(Mutex::new(Vec::<String>::new()));
        let captured = seen.clone();
        let server = std::thread::spawn(move || {
            for _ in 0..4 {
                let Ok((mut stream, _)) = listener.accept() else {
                    break;
                };
                let request = read_http(&mut stream);
                if request.is_empty() {
                    break;
                }
                captured.lock().unwrap().push(request);
                let body = r#"{"store_id":"store-1","areas":[]}"#;
                let response = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });

        let path = std::env::temp_dir().join(format!("floor-bearer-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.save_register_session(&cashier(), "online", crate::auth::now_secs(), Some("tok-live"))
            .unwrap();
        save_table(&db, "store-1", &json!({"label": "T-13", "seats": 4})).unwrap();
        flush_with(
            &db,
            &test_config(&format!("http://{addr}")),
            true,
            Some("tok-live"),
        )
        .unwrap();
        wake_listener(addr);
        let _ = server.join();
        let requests = seen.lock().unwrap().clone();
        assert!(!requests.is_empty());
        assert!(requests.iter().all(|request| request.to_lowercase().contains("authorization: bearer tok-live")));
        assert!(requests.iter().any(|request| request.contains("\"revision\":1") || request.contains("\"revision\": 1")));
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn a_signed_in_table_403_stays_retryable_while_the_till_is_unlocked() {
        use std::io::Write;
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let server = std::thread::spawn(move || {
            for _ in 0..4 {
                let Ok((mut stream, _)) = listener.accept() else {
                    break;
                };
                let request = read_http(&mut stream);
                if request.is_empty() {
                    break;
                }
                let body = r#"{"error":{"message":"This action requires a signed-in user."}}"#;
                let response = format!(
                    "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });

        let path = std::env::temp_dir().join(format!("floor-403-{}.sqlite", new_id()));
        let db = Db::open(&path).unwrap();
        db.save_register_session(&cashier(), "online", crate::auth::now_secs(), Some("tok-live"))
            .unwrap();
        save_table(&db, "store-1", &json!({"label": "T-13", "seats": 4})).unwrap();
        flush_with(
            &db,
            &test_config(&format!("http://{addr}")),
            true,
            Some("tok-live"),
        )
        .unwrap();
        wake_listener(addr);
        let _ = server.join();
        let error = last_floor_error(&db).unwrap_or_default();
        assert!(error.to_lowercase().contains("signed-in user"));
        let failed: i64 = db
            .read(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'dining_table' AND status IN ('needs_attention', 'failed')",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(failed, 0);
        assert!(pending_floor(&db) >= 1);
        let _ = std::fs::remove_file(path);
    }
}
