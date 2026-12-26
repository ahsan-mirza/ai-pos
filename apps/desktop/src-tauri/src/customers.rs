use std::collections::HashMap;
use std::time::Duration;

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::auth::Session;
use crate::db::{insert_events, Db, QueuedEvent};
use crate::sync::DesktopConfig;

const PRICE_TIERS: [&str; 4] = ["RETAIL", "TIER_1", "TIER_2", "DISTRIBUTOR"];
const PAYMENT_TERMS: [&str; 4] = ["DUE_ON_RECEIPT", "NET_15", "NET_30", "NET_60"];
const CUSTOMERS_MANAGE: &str = "customers:manage";

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS customers (
            id TEXT PRIMARY KEY,
            search_text TEXT NOT NULL,
            customer_type TEXT NOT NULL,
            payload TEXT NOT NULL,
            fetched_at INTEGER NOT NULL
        );
        ",
    )
    .map_err(|err| err.to_string())?;
    // Customers added at this register stay in the cache until the server's list includes them.
    let has_local_flag = conn
        .query_row(
            "SELECT 1 FROM pragma_table_info('customers') WHERE name = 'local_only'",
            [],
            |_| Ok(()),
        )
        .optional()
        .map_err(|err| err.to_string())?
        .is_some();
    if !has_local_flag {
        conn.execute(
            "ALTER TABLE customers ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0",
            [],
        )
        .map_err(|err| err.to_string())?;
    }
    Ok(())
}

#[derive(Deserialize)]
pub struct NewCustomer {
    pub id: String,
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub customer_type: String,
    pub company_name: Option<String>,
    pub trn_vat_number: Option<String>,
    pub price_tier: String,
    pub credit_limit_cents: i64,
    pub payment_terms: String,
    pub at: String,
    #[serde(default)]
    pub birthday: Option<String>,
    #[serde(default)]
    pub gender: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

fn cleaned(value: &Option<String>, max: usize) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|text| !text.is_empty())
        .map(|text| text.chars().take(max).collect())
}

/// Adds a customer at the register: cached at once so the sale can carry it offline, and queued as a `customer`
/// sync event. Credit terms and discounted tiers need customers:manage, as on the server.
pub fn create(db: &Db, session: &Session, input: &NewCustomer) -> Result<Value, String> {
    if input.id.len() != 36 || !input.id.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
        return Err("Customer id must be a UUID.".into());
    }
    let name: String = input.name.trim().chars().take(120).collect();
    if name.is_empty() {
        return Err("Enter the customer's name.".into());
    }
    let wholesale = input.customer_type == "WHOLESALE";
    if !wholesale && input.customer_type != "RETAIL" {
        return Err("Choose retail or wholesale.".into());
    }
    let company = cleaned(&input.company_name, 160);
    if wholesale && company.is_none() {
        return Err("Wholesale customers need a company name.".into());
    }
    let trusted = session
        .user
        .permissions
        .iter()
        .any(|item| item == CUSTOMERS_MANAGE);
    let (tier, credit, terms) = if wholesale && trusted {
        if !PRICE_TIERS.contains(&input.price_tier.as_str())
            || !PAYMENT_TERMS.contains(&input.payment_terms.as_str())
        {
            return Err("Choose a price tier and payment terms.".into());
        }
        (
            input.price_tier.clone(),
            input.credit_limit_cents.clamp(0, 10_000_000_000),
            input.payment_terms.clone(),
        )
    } else {
        ("RETAIL".to_string(), 0, "DUE_ON_RECEIPT".to_string())
    };
    let payload = json!({
        "id": input.id,
        "created_by_id": session.user.id,
        "name": name,
        "phone": cleaned(&input.phone, 40),
        "email": cleaned(&input.email, 254),
        "customer_type": input.customer_type,
        "company_name": if wholesale { company.clone() } else { None },
        "trn_vat_number": if wholesale { cleaned(&input.trn_vat_number, 32) } else { None },
        "price_tier": tier,
        "credit_limit_cents": credit,
        "payment_terms": terms,
        "birthday": cleaned(&input.birthday, 10),
        "gender": cleaned(&input.gender, 12),
        "notes": cleaned(&input.notes, 500),
    });
    let mut display = payload.clone();
    if let Some(object) = display.as_object_mut() {
        object.remove("created_by_id");
        for (key, value) in [
            ("code", json!("NEW")),
            ("current_balance_cents", json!(0)),
            ("available_credit_cents", json!(credit)),
            ("address", Value::Null),
            ("is_active", json!(true)),
            ("overdue_cents", json!(0)),
            ("open_invoice_count", json!(0)),
            ("cheque_exposure_cents", json!(0)),
            ("credit_hold", json!(false)),
            ("credit_hold_reason", Value::Null),
            ("whatsapp_opt_in", json!(false)),
            ("sms_opt_in", json!(false)),
            ("email_opt_in", json!(false)),
            ("loyalty_points", json!(0)),
            ("pending_on_account_cents", json!(0)),
            ("created_at", json!(input.at)),
            ("updated_at", json!(input.at)),
        ] {
            object.insert(key.into(), value);
        }
    }
    let key = format!("customer-{}", input.id);
    db.transaction(|tx| {
        tx.execute(
            "INSERT INTO customers (id, search_text, customer_type, payload, fetched_at, local_only)
             VALUES (?1, ?2, ?3, ?4, strftime('%s','now'), 1)",
            params![input.id, search_text(&display), input.customer_type, display.to_string()],
        )
        .map_err(|err| err.to_string())?;
        insert_events(
            tx,
            &key,
            &[QueuedEvent {
                id: key.clone(),
                idempotency_key: key.clone(),
                entity_type: "customer".into(),
                operation: "upsert".into(),
                payload,
                occurred_at: input.at.clone(),
            }],
        )
    })?;
    Ok(display)
}

#[derive(Serialize)]
pub struct CustomerSnapshot {
    pub customers: Vec<Value>,
    pub source: &'static str,
    pub message: Option<String>,
}

/// Replaces the offline customer cache from the API; falls back to the cache when the API is unreachable.
pub fn refresh(db: &Db, config: &DesktopConfig) -> Result<CustomerSnapshot, String> {
    match fetch(config) {
        Ok(customers) => {
            db.transaction(|tx| {
                tx.execute("DELETE FROM customers WHERE local_only = 0", []).map_err(|err| err.to_string())?;
                for customer in &customers {
                    let id = customer.get("id").and_then(Value::as_str).unwrap_or_default();
                    let kind = customer.get("customer_type").and_then(Value::as_str).unwrap_or("RETAIL");
                    tx.execute(
                        "INSERT OR REPLACE INTO customers (id, search_text, customer_type, payload, fetched_at, local_only)
                         VALUES (?1, ?2, ?3, ?4, strftime('%s','now'), 0)",
                        params![id, search_text(customer), kind, customer.to_string()],
                    )
                    .map_err(|err| err.to_string())?;
                }
                Ok(())
            })?;
            Ok(CustomerSnapshot {
                customers: with_pending(db, customers)?,
                source: "api",
                message: None,
            })
        }
        Err(reason) => Ok(CustomerSnapshot {
            customers: search(db, "", 500)?,
            source: "cache",
            message: Some(reason),
        }),
    }
}

/// Matches name, company, code, phone, or TRN. Balances include on-account sales still waiting to sync.
pub fn search(db: &Db, query: &str, limit: i64) -> Result<Vec<Value>, String> {
    let like = format!(
        "%{}%",
        query
            .trim()
            .to_lowercase()
            .replace('%', "")
            .replace('_', "")
    );
    let rows: Vec<String> = db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT payload FROM customers WHERE search_text LIKE ?1
                 ORDER BY customer_type DESC, search_text LIMIT ?2",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(params![like, limit], |row| row.get::<_, String>(0))
            .map_err(|err| err.to_string())?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
            .map_err(|err| err.to_string())
    })?;
    let customers = rows
        .iter()
        .filter_map(|raw| serde_json::from_str::<Value>(raw).ok())
        .collect();
    with_pending(db, customers)
}

fn with_pending(db: &Db, customers: Vec<Value>) -> Result<Vec<Value>, String> {
    let pending = pending_on_account(db)?;
    let settled = pending_settlements(db)?;
    Ok(customers
        .into_iter()
        .map(|mut customer| {
            let id = customer
                .get("id")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_string();
            let extra = pending.get(&id).copied().unwrap_or(0);
            if let Some(object) = customer.as_object_mut() {
                let includes = object
                    .get("balance_includes_pending_settlements")
                    .and_then(Value::as_bool)
                    .unwrap_or(false);
                let relief = if includes {
                    0
                } else {
                    settled.get(&id).copied().unwrap_or(0)
                };
                let balance = object
                    .get("current_balance_cents")
                    .and_then(Value::as_i64)
                    .unwrap_or(0)
                    + extra
                    - relief;
                let limit = object
                    .get("credit_limit_cents")
                    .and_then(Value::as_i64)
                    .unwrap_or(0);
                object.insert("current_balance_cents".into(), Value::from(balance));
                object.insert(
                    "available_credit_cents".into(),
                    Value::from(limit - balance),
                );
                object.insert("pending_on_account_cents".into(), Value::from(extra));
            }
            customer
        })
        .collect())
}

/// Payments recorded on this register that the server has not accepted yet.
fn pending_settlements(db: &Db) -> Result<HashMap<String, i64>, String> {
    db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT customer_id, COALESCE(SUM(-amount), 0)
                 FROM customer_ledger
                 WHERE entry_type = 'credit' AND amount < 0 AND sync_status != 'synced'
                 GROUP BY customer_id",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<rusqlite::Result<HashMap<_, _>>>()
            .map_err(|err| err.to_string())
    })
}

/// On-account amounts per customer in sales queued on this register but not yet accepted by the API.
fn pending_on_account(db: &Db) -> Result<HashMap<String, i64>, String> {
    db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT json_extract(q.payload, '$.customer_id'), SUM(json_extract(t.value, '$.amount_cents'))
                 FROM sync_queue q, json_each(q.payload, '$.tenders') t
                 WHERE q.entity_type = 'sale' AND q.status = 'pending'
                   AND json_extract(t.value, '$.method') IN ('on_account', 'credit')
                   AND json_extract(q.payload, '$.customer_id') IS NOT NULL
                 GROUP BY 1",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?)))
            .map_err(|err| err.to_string())?;
        rows.collect::<rusqlite::Result<HashMap<_, _>>>().map_err(|err| err.to_string())
    })
}

fn search_text(customer: &Value) -> String {
    [
        "name",
        "company_name",
        "code",
        "phone",
        "trn_vat_number",
        "email",
    ]
    .iter()
    .filter_map(|field| customer.get(*field).and_then(Value::as_str))
    .collect::<Vec<_>>()
    .join(" ")
    .to_lowercase()
}

fn fetch(config: &DesktopConfig) -> Result<Vec<Value>, String> {
    let response = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|err| err.to_string())?
        .get(format!("{}/api/v1/customers/sync", config.api_base_url))
        .headers(config.auth_headers())
        .send()
        .map_err(|err| format!("The server is unreachable: {err}"))?;
    let status = response.status();
    if !status.is_success() {
        return Err(format!("Customer sync failed ({}).", status.as_u16()));
    }
    response.json().map_err(|err| err.to_string())
}

fn query_value(path: &str, key: &str) -> Option<String> {
    let query = path.split_once('?')?.1;
    for pair in query.split('&') {
        let mut parts = pair.splitn(2, '=');
        if parts.next() == Some(key) {
            return Some(parts.next().unwrap_or("").to_string());
        }
    }
    None
}

fn all_customers(db: &Db) -> Result<Vec<Value>, String> {
    search(db, "", 5000)
}

/// Customer reads the directory can answer from SQLite when the server is unreachable.
pub fn serve_get(db: &Db, path: &str) -> Result<Option<Value>, String> {
    let bare = path.split('?').next().unwrap_or(path);
    if bare == "/api/v1/customers" || bare == "/api/v1/customers/sync" {
        let mut rows = all_customers(db)?;
        let include_inactive = query_value(path, "include_inactive").as_deref() == Some("true");
        if !include_inactive && bare == "/api/v1/customers" {
            rows.retain(|row| row.get("is_active").and_then(Value::as_bool).unwrap_or(true));
        }
        if let Some(query) = query_value(path, "q").or_else(|| query_value(path, "query")) {
            let needle = query.to_lowercase();
            rows.retain(|row| search_text(row).contains(&needle));
        }
        if bare == "/api/v1/customers/sync" {
            return Ok(Some(Value::Array(rows)));
        }
        let offset = query_value(path, "offset")
            .and_then(|value| value.parse::<usize>().ok())
            .unwrap_or(0);
        let limit = query_value(path, "limit")
            .and_then(|value| value.parse::<usize>().ok())
            .unwrap_or(rows.len());
        let total = rows.len();
        let page = rows.into_iter().skip(offset).take(limit).collect::<Vec<_>>();
        if path.contains("offset=") {
            return Ok(Some(json!({ "rows": page, "total": total })));
        }
        return Ok(Some(Value::Array(page)));
    }
    let Some(rest) = bare.strip_prefix("/api/v1/customers/") else {
        return Ok(None);
    };
    let mut parts = rest.split('/');
    let Some(id) = parts.next() else {
        return Ok(None);
    };
    if id == "statements" || id == "sync" {
        return Ok(None);
    }
    let Some(customer) = find(db, id)? else {
        return Ok(None);
    };
    match parts.next() {
        None => Ok(Some(customer)),
        Some("statement") => Ok(Some(statement(db, &customer)?)),
        Some("history") => Ok(Some(json!([]))),
        _ => Ok(None),
    }
}

pub fn find(db: &Db, id: &str) -> Result<Option<Value>, String> {
    let rows = all_customers(db)?;
    Ok(rows.into_iter().find(|row| row.get("id").and_then(Value::as_str) == Some(id)))
}

pub fn remember_rows(db: &Db, rows: &[Value]) -> Result<(), String> {
    db.transaction(|tx| {
        for customer in rows {
            let id = customer.get("id").and_then(Value::as_str).unwrap_or_default();
            if id.is_empty() {
                continue;
            }
            let kind = customer
                .get("customer_type")
                .and_then(Value::as_str)
                .unwrap_or("RETAIL");
            tx.execute(
                "INSERT INTO customers (id, search_text, customer_type, payload, fetched_at, local_only)
                 VALUES (?1, ?2, ?3, ?4, strftime('%s','now'), 0)
                 ON CONFLICT(id) DO UPDATE SET search_text = excluded.search_text, customer_type = excluded.customer_type,
                   payload = excluded.payload, fetched_at = excluded.fetched_at,
                   local_only = CASE WHEN customers.local_only = 1 THEN 1 ELSE 0 END",
                params![id, search_text(customer), kind, customer.to_string()],
            )
            .map_err(|err| err.to_string())?;
        }
        Ok(())
    })
}

pub fn remember_response(db: &Db, path: &str, body: &Value) -> Result<(), String> {
    let bare = path.split('?').next().unwrap_or(path);
    if !bare.starts_with("/api/v1/customers") {
        return Ok(());
    }
    if let Some(rows) = body.as_array() {
        return remember_rows(db, rows);
    }
    if let Some(rows) = body.get("rows").and_then(Value::as_array) {
        return remember_rows(db, rows);
    }
    if body.get("id").and_then(Value::as_str).is_some() && body.get("name").is_some() {
        return remember_rows(db, std::slice::from_ref(body));
    }
    if let Some(customer) = body.get("customer") {
        return remember_rows(db, std::slice::from_ref(customer));
    }
    Ok(())
}

fn display_customer(id: &str, body: &Value, balance: i64) -> Value {
    let limit = body.get("credit_limit_cents").and_then(Value::as_i64).unwrap_or(0);
    let now = crate::api_cache::chrono_now();
    let mut customer = body.clone();
    if let Some(object) = customer.as_object_mut() {
        object.insert("id".into(), json!(id));
        object.entry("code").or_insert(json!("NEW"));
        object.entry("current_balance_cents").or_insert(json!(balance));
        object.insert("available_credit_cents".into(), json!(limit - balance));
        object.entry("overdue_cents").or_insert(json!(0));
        object.entry("open_invoice_count").or_insert(json!(0));
        object.entry("is_active").or_insert(json!(true));
        object.entry("created_at").or_insert(json!(now.clone()));
        object.insert("updated_at".into(), json!(now));
        object.entry("pending_on_account_cents").or_insert(json!(0));
    }
    customer
}

/// Saves a customer created on this register and queues the same `customer` sync event checkout uses.
pub fn create_from_body(db: &Db, session: &Session, body: &Value) -> Result<Value, String> {
    let name = body.get("name").and_then(Value::as_str).unwrap_or("").trim();
    if name.is_empty() {
        return Err("Enter the customer's name.".into());
    }
    let id = body
        .get("id")
        .and_then(Value::as_str)
        .filter(|value| value.len() == 36)
        .map(str::to_string)
        .unwrap_or_else(crate::api_cache::new_id);
    if find(db, &id)?.is_some() {
        return find(db, &id)?.ok_or_else(|| "Customer could not be saved.".to_string());
    }
    let customer = display_customer(&id, body, 0);
    let mut payload = body.clone();
    if let Some(object) = payload.as_object_mut() {
        object.insert("id".into(), json!(id));
        object.insert("created_by_id".into(), json!(session.user.id));
        object.insert("name".into(), json!(name));
    }
    let kind = customer
        .get("customer_type")
        .and_then(Value::as_str)
        .unwrap_or("RETAIL")
        .to_string();
    let key = format!("customer-{id}");
    let at = crate::api_cache::chrono_now();
    db.transaction(|tx| {
        tx.execute(
            "INSERT INTO customers (id, search_text, customer_type, payload, fetched_at, local_only)
             VALUES (?1, ?2, ?3, ?4, strftime('%s','now'), 1)",
            params![id, search_text(&customer), kind, customer.to_string()],
        )
        .map_err(|err| err.to_string())?;
        insert_events(
            tx,
            &key,
            &[QueuedEvent {
                id: key.clone(),
                idempotency_key: key.clone(),
                entity_type: "customer".into(),
                operation: "upsert".into(),
                payload,
                occurred_at: at,
            }],
        )
    })?;
    Ok(customer)
}

pub fn update_from_body(db: &Db, id: &str, body: &Value) -> Result<Value, String> {
    let mut customer = find(db, id)?.ok_or_else(|| "This customer is not saved on the register.".to_string())?;
    if let (Some(current), Some(changes)) = (customer.as_object_mut(), body.as_object()) {
        for (key, value) in changes {
            current.insert(key.clone(), value.clone());
        }
        current.insert("updated_at".into(), json!(crate::api_cache::chrono_now()));
    }
    let kind = customer
        .get("customer_type")
        .and_then(Value::as_str)
        .unwrap_or("RETAIL")
        .to_string();
    db.read(|conn| {
        conn.execute(
            "UPDATE customers SET search_text = ?2, customer_type = ?3, payload = ?4, local_only = 1 WHERE id = ?1",
            params![id, search_text(&customer), kind, customer.to_string()],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })?;
    crate::api_cache::enqueue(db, "PATCH", &format!("/api/v1/customers/{id}"), Some(body))?;
    Ok(customer)
}

pub fn adjust(db: &Db, id: &str, body: &Value) -> Result<Value, String> {
    let mut customer = find(db, id)?.ok_or_else(|| "This customer is not saved on the register.".to_string())?;
    let amount = body.get("amount_cents").and_then(Value::as_i64).unwrap_or(0);
    if amount == 0 {
        return Err("Enter an amount.".into());
    }
    let balance = customer.get("current_balance_cents").and_then(Value::as_i64).unwrap_or(0) + amount;
    let limit = customer.get("credit_limit_cents").and_then(Value::as_i64).unwrap_or(0);
    if let Some(object) = customer.as_object_mut() {
        object.insert("current_balance_cents".into(), json!(balance));
        object.insert("available_credit_cents".into(), json!(limit - balance));
        object.insert("updated_at".into(), json!(crate::api_cache::chrono_now()));
    }
    let entry_id = crate::api_cache::new_id();
    let now = crate::api_cache::chrono_now();
    let note = body.get("note").and_then(Value::as_str).unwrap_or("").to_string();
    db.transaction(|tx| {
        tx.execute(
            "UPDATE customers SET payload = ?2, search_text = ?3 WHERE id = ?1",
            params![id, customer.to_string(), search_text(&customer)],
        )
        .map_err(|err| err.to_string())?;
        tx.execute(
            "INSERT OR IGNORE INTO customer_ledger (
                entry_uuid, customer_id, invoice_uuid, entry_type, amount, balance_after, created_at, sync_status, note
             ) VALUES (?1, ?2, '', 'adjustment', ?3, ?4, ?5, 'pending', ?6)",
            params![entry_id, id, amount, balance, now, note],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    })?;
    crate::api_cache::enqueue(
        db,
        "POST",
        &format!("/api/v1/customers/{id}/adjustments"),
        Some(body),
    )?;
    Ok(customer)
}

fn statement(db: &Db, customer: &Value) -> Result<Value, String> {
    let id = customer.get("id").and_then(Value::as_str).unwrap_or("");
    let (entries, invoices, currency) = db.read(|conn| {
        let mut ledger = conn
            .prepare(
                "SELECT entry_uuid, entry_type, amount, balance_after, created_at, COALESCE(note, ''), COALESCE(method, ''), COALESCE(reference, ''), invoice_uuid
                 FROM customer_ledger WHERE customer_id = ?1 ORDER BY created_at",
            )
            .map_err(|err| err.to_string())?;
        let rows = ledger
            .query_map(params![id], |row| {
                let kind: String = row.get(1)?;
                let invoice: String = row.get(8)?;
                Ok(json!({
                    "id": row.get::<_, String>(0)?,
                    "entry_type": match kind.as_str() {
                        "credit" => "PAYMENT",
                        "adjustment" => "ADJUSTMENT",
                        _ => "INVOICE",
                    },
                    "amount_cents": row.get::<_, i64>(2)?,
                    "balance_after_cents": row.get::<_, i64>(3)?,
                    "sale_id": if invoice.is_empty() { Value::Null } else { json!(invoice) },
                    "invoice": Value::Null,
                    "due_date": Value::Null,
                    "method": row.get::<_, String>(6)?,
                    "reference": row.get::<_, String>(7)?,
                    "note": row.get::<_, String>(5)?,
                    "created_at": row.get::<_, String>(4)?,
                }))
            })
            .map_err(|err| err.to_string())?;
        let entries = rows.collect::<rusqlite::Result<Vec<_>>>().map_err(|err| err.to_string())?;
        let mut sales = conn
            .prepare(
                "SELECT invoice_uuid, invoice_number, created_at, grand_total, paid_cents, due_cents, payment_status, currency
                 FROM sales WHERE customer_id = ?1 AND due_cents > 0 ORDER BY created_at",
            )
            .map_err(|err| err.to_string())?;
        let invoice_rows = sales
            .query_map(params![id], |row| {
                Ok(json!({
                    "sale_id": row.get::<_, String>(0)?,
                    "invoice": row.get::<_, String>(1)?,
                    "created_at": row.get::<_, String>(2)?,
                    "due_date": Value::Null,
                    "total_cents": row.get::<_, i64>(3)?,
                    "amount_paid_cents": row.get::<_, i64>(4)?,
                    "due_balance_cents": row.get::<_, i64>(5)?,
                    "days_overdue": 0,
                    "payment_status": row.get::<_, String>(6)?,
                    "currency": row.get::<_, String>(7)?,
                }))
            })
            .map_err(|err| err.to_string())?;
        let invoices = invoice_rows.collect::<rusqlite::Result<Vec<_>>>().map_err(|err| err.to_string())?;
        let currency = invoices
            .first()
            .and_then(|row| row.get("currency").and_then(Value::as_str))
            .unwrap_or("AED")
            .to_string();
        Ok((entries, invoices, currency))
    })?;
    let balance = customer.get("current_balance_cents").and_then(Value::as_i64).unwrap_or(0);
    let invoiced: i64 = entries
        .iter()
        .filter(|row| row.get("entry_type").and_then(Value::as_str) == Some("INVOICE"))
        .map(|row| row.get("amount_cents").and_then(Value::as_i64).unwrap_or(0))
        .sum();
    let paid: i64 = entries
        .iter()
        .filter(|row| row.get("entry_type").and_then(Value::as_str) == Some("PAYMENT"))
        .map(|row| row.get("amount_cents").and_then(Value::as_i64).unwrap_or(0).abs())
        .sum();
    Ok(json!({
        "customer": customer,
        "currency": currency,
        "entries": entries,
        "open_invoices": invoices.iter().map(|row| {
            let mut copy = row.clone();
            if let Some(object) = copy.as_object_mut() { object.remove("currency"); }
            copy
        }).collect::<Vec<_>>(),
        "aging": { "current": balance.max(0), "days_1_30": 0, "days_31_60": 0, "days_61_90": 0, "days_90_plus": 0 },
        "total_invoiced_cents": invoiced,
        "total_paid_cents": paid,
        "generated_at": crate::api_cache::chrono_now(),
    }))
}

/// Offline customer writes the directory posts through the retail passthrough.
pub fn serve_write(db: &Db, session: &Session, method: &str, path: &str, body: &Value) -> Result<Option<Value>, String> {
    let bare = path.split('?').next().unwrap_or(path);
    if method == "POST" && bare == "/api/v1/customers" {
        return create_from_body(db, session, body).map(Some);
    }
    let Some(rest) = bare.strip_prefix("/api/v1/customers/") else {
        return Ok(None);
    };
    let mut parts = rest.split('/');
    let Some(id) = parts.next() else {
        return Ok(None);
    };
    match (method, parts.next()) {
        ("PATCH", None) => update_from_body(db, id, body).map(Some),
        ("POST", Some("adjustments")) => adjust(db, id, body).map(Some),
        _ => Ok(None),
    }
}
