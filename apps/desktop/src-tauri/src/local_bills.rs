//! Local bill archive. A completed sale, return, or cancellation is written here in the same
//! SQLite transaction as its sync-queue row, and Sale History reads this table. The cloud is
//! updated later by the existing outbox flush and by a background pull. Amounts are integer cents.

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::db::{insert_events, Db, QueuedEvent};
use crate::sync::DesktopConfig;

const RETENTION_DAYS: &str = "-90 days";

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS sales (
            invoice_uuid TEXT PRIMARY KEY,
            invoice_number TEXT NOT NULL DEFAULT '',
            branch_id TEXT NOT NULL DEFAULT '',
            tenant_id TEXT NOT NULL DEFAULT '',
            customer_id TEXT NOT NULL DEFAULT '',
            customer_name TEXT NOT NULL DEFAULT '',
            subtotal INTEGER NOT NULL DEFAULT 0,
            tax_total INTEGER NOT NULL DEFAULT 0,
            discount_total INTEGER NOT NULL DEFAULT 0,
            grand_total INTEGER NOT NULL DEFAULT 0,
            payment_method TEXT NOT NULL DEFAULT '',
            payment_status TEXT NOT NULL DEFAULT 'PAID',
            status TEXT NOT NULL DEFAULT 'completed',
            created_by_user_id TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            sync_status TEXT NOT NULL DEFAULT 'pending',
            currency TEXT NOT NULL DEFAULT '',
            channel TEXT NOT NULL DEFAULT 'RETAIL',
            paid_cents INTEGER NOT NULL DEFAULT 0,
            due_cents INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS ix_sales_branch_created ON sales(branch_id, created_at);
        CREATE TABLE IF NOT EXISTS sale_items (
            item_uuid TEXT PRIMARY KEY,
            invoice_uuid TEXT NOT NULL,
            product_id TEXT NOT NULL DEFAULT '',
            product_name TEXT NOT NULL DEFAULT '',
            qty INTEGER NOT NULL DEFAULT 0,
            unit_price INTEGER NOT NULL DEFAULT 0,
            tax_amount INTEGER NOT NULL DEFAULT 0,
            line_total INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(invoice_uuid) REFERENCES sales(invoice_uuid) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS ix_sale_items_invoice ON sale_items(invoice_uuid);
        CREATE TABLE IF NOT EXISTS sale_payments (
            payment_uuid TEXT PRIMARY KEY,
            invoice_uuid TEXT NOT NULL,
            method TEXT NOT NULL DEFAULT '',
            amount INTEGER NOT NULL DEFAULT 0,
            reference TEXT NOT NULL DEFAULT '',
            paid_at TEXT NOT NULL DEFAULT '',
            FOREIGN KEY(invoice_uuid) REFERENCES sales(invoice_uuid) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS ix_sale_payments_invoice ON sale_payments(invoice_uuid);
        CREATE TABLE IF NOT EXISTS customer_ledger (
            entry_uuid TEXT PRIMARY KEY,
            customer_id TEXT NOT NULL,
            invoice_uuid TEXT NOT NULL,
            entry_type TEXT NOT NULL,
            amount INTEGER NOT NULL,
            balance_after INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            sync_status TEXT NOT NULL DEFAULT 'pending'
        );
        CREATE INDEX IF NOT EXISTS ix_customer_ledger_customer ON customer_ledger(customer_id, created_at);
        ",
    )
    .map_err(|err| err.to_string())?;
    ledger_columns(conn)?;
    sale_item_columns(conn)?;
    sale_sync_columns(conn)?;
    backfill(conn)
}

fn sale_sync_columns(conn: &Connection) -> Result<(), String> {
    for (name, ddl) in [
        ("local_id", "ALTER TABLE sales ADD COLUMN local_id TEXT NOT NULL DEFAULT ''"),
        ("server_id", "ALTER TABLE sales ADD COLUMN server_id TEXT"),
    ] {
        let present = conn
            .prepare("SELECT 1 FROM pragma_table_info('sales') WHERE name = ?1")
            .map_err(|err| err.to_string())?
            .exists(params![name])
            .map_err(|err| err.to_string())?;
        if !present {
            conn.execute(ddl, []).map_err(|err| err.to_string())?;
        }
    }
    conn.execute(
        "UPDATE sales SET local_id = invoice_uuid WHERE local_id = '' OR local_id IS NULL",
        [],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn sale_item_columns(conn: &Connection) -> Result<(), String> {
    let present = conn
        .prepare("SELECT 1 FROM pragma_table_info('sale_items') WHERE name = 'price_option_id'")
        .map_err(|err| err.to_string())?
        .exists(params![])
        .map_err(|err| err.to_string())?;
    if !present {
        conn.execute(
            "ALTER TABLE sale_items ADD COLUMN price_option_id TEXT NOT NULL DEFAULT ''",
            [],
        )
        .map_err(|err| err.to_string())?;
    }
    Ok(())
}

/// Settlement rows keep the method, reference, and note. Existing debit rows stay valid.
fn ledger_columns(conn: &Connection) -> Result<(), String> {
    for (name, ddl) in [
        (
            "method",
            "ALTER TABLE customer_ledger ADD COLUMN method TEXT NOT NULL DEFAULT ''",
        ),
        (
            "reference",
            "ALTER TABLE customer_ledger ADD COLUMN reference TEXT NOT NULL DEFAULT ''",
        ),
        (
            "note",
            "ALTER TABLE customer_ledger ADD COLUMN note TEXT NOT NULL DEFAULT ''",
        ),
    ] {
        let present = conn
            .prepare("SELECT 1 FROM pragma_table_info('customer_ledger') WHERE name = ?1")
            .map_err(|err| err.to_string())?
            .exists(params![name])
            .map_err(|err| err.to_string())?;
        if !present {
            conn.execute(ddl, []).map_err(|err| err.to_string())?;
        }
    }
    Ok(())
}

/// Writes the bill rows for sale and return events. Called from the queue insert, so a failure
/// rolls the queue row back too.
pub fn archive(tx: &rusqlite::Transaction<'_>, events: &[QueuedEvent]) -> Result<(), String> {
    for event in events {
        match event.entity_type.as_str() {
            "sale" => write_queued_sale(tx, event)?,
            "sale_return" => {
                record_return(tx, &event.id, &event.payload, &event.occurred_at, "pending")?
            }
            _ => {}
        }
    }
    Ok(())
}

/// A return that the server already committed. The queue row is stored as synced, so the local
/// bill status changes without a second push.
pub fn record_return(
    tx: &rusqlite::Transaction<'_>,
    event_id: &str,
    payload: &Value,
    occurred_at: &str,
    sync_status: &str,
) -> Result<(), String> {
    let sale_id = text(payload, "original_sale_id");
    if sale_id.is_empty() {
        return Ok(());
    }
    let refund = number(payload, "total_refund_cents");
    let total: i64 = tx
        .query_row(
            "SELECT grand_total FROM sales WHERE invoice_uuid = ?1",
            params![sale_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())?
        .unwrap_or(0);
    let status = if total > 0 && refund > 0 && refund < total {
        "partially_refunded"
    } else {
        "refunded"
    };
    tx.execute(
        "UPDATE sales SET status = ?1,
            sync_status = CASE WHEN ?2 = 'pending' THEN 'pending' ELSE sync_status END,
            updated_at = ?3
         WHERE invoice_uuid = ?4",
        params![status, sync_status, occurred_at, sale_id],
    )
    .map_err(|err| err.to_string())?;
    if sync_status == "pending" {
        mirror_outbox(
            tx,
            event_id,
            payload,
            "sale",
            &sale_id,
            occurred_at,
            "pending",
        )?;
    }
    Ok(())
}

/// After a batch is accepted, the local bill stays on this till and is marked synced.
/// A sale that still has an unpushed outbox event is left pending so a pull cannot overwrite it.
pub fn note_synced(conn: &Connection, batch_id: &str) -> Result<(), String> {
    conn.execute(
        "UPDATE sales SET sync_status = 'synced', server_id = COALESCE(server_id, invoice_uuid)
         WHERE invoice_uuid IN (
            SELECT entity_uuid FROM sync_outbox
            WHERE sync_status = 'synced'
              AND event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?1)
         )
         AND NOT EXISTS (
            SELECT 1 FROM sync_outbox open
            WHERE open.entity_uuid = sales.invoice_uuid AND open.sync_status != 'synced'
         )",
        params![batch_id],
    )
    .map_err(|err| err.to_string())?;
    // The sale is the cloud write. Accepting it posts the receivable once, so the local ledger row
    // and its outbox event are marked synced with that same batch.
    conn.execute(
        "UPDATE customer_ledger SET sync_status = 'synced'
         WHERE invoice_uuid IN (
            SELECT entity_uuid FROM sync_outbox
            WHERE entity_type = 'sale' AND sync_status = 'synced'
              AND event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?1)
         )",
        params![batch_id],
    )
    .map_err(|err| err.to_string())?;
    conn.execute(
        "UPDATE customer_ledger SET sync_status = 'synced'
         WHERE entry_uuid IN (
            SELECT entity_uuid FROM sync_outbox
            WHERE entity_type = 'customer_ledger' AND sync_status = 'synced'
              AND event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?1)
         )",
        params![batch_id],
    )
    .map_err(|err| err.to_string())?;
    conn.execute(
        "UPDATE sync_outbox SET sync_status = 'synced'
         WHERE entity_type = 'customer_ledger'
           AND entity_uuid IN (SELECT entry_uuid FROM customer_ledger WHERE sync_status = 'synced')",
        params![],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

#[derive(Serialize)]
pub struct BillPage {
    pub bills: Vec<LocalBill>,
    pub kpis: BillKpis,
}

#[derive(Serialize)]
pub struct BillKpis {
    pub count: i64,
    pub sales_cents: i64,
    pub returns: i64,
    pub cancelled: i64,
    pub currency: String,
}

#[derive(Serialize)]
pub struct LocalBill {
    pub id: String,
    pub cashier_id: String,
    pub status: String,
    pub currency: String,
    pub payment_method: String,
    pub subtotal_cents: i64,
    pub tax_cents: i64,
    pub total_cents: i64,
    pub discount_cents: i64,
    pub client_sale_id: String,
    pub invoice_number: String,
    pub items: Vec<LocalItem>,
    pub sale_type: String,
    pub customer_id: Option<String>,
    pub customer_name: String,
    pub payment_status: String,
    pub amount_paid_cents: i64,
    pub due_balance_cents: i64,
    pub tenders: Vec<LocalTender>,
    pub created_at: String,
    pub sync_status: String,
}

#[derive(Serialize)]
pub struct LocalItem {
    pub description: String,
    pub quantity: i64,
    pub unit_price_cents: i64,
    pub tax_cents: i64,
    pub line_total_cents: i64,
}

#[derive(Serialize)]
pub struct LocalTender {
    pub method: String,
    pub amount_cents: i64,
    pub reference: String,
}

pub fn page(
    db: &Db,
    branch_id: &str,
    from: &str,
    to: &str,
    query: &str,
) -> Result<BillPage, String> {
    db.read(|conn| {
        prune(conn)?;
        let kpis = kpis(conn, branch_id, from, to)?;
        let bills = list_bills(conn, branch_id, from, to, query)?;
        Ok(BillPage { bills, kpis })
    })
}

/// Copies server bills into the local archive. A row that is still pending, or that has an
/// outbox event which is not synced, is left untouched.
pub fn remember(db: &Db, rows: &[Value]) -> Result<usize, String> {
    db.transaction(|tx| {
        let mut applied = 0;
        for row in rows {
            if row
                .get("is_quote_proforma")
                .and_then(|item| item.as_bool())
                .unwrap_or(false)
            {
                continue;
            }
            let id = text(row, "id");
            if id.is_empty() || blocked(tx, &id)? {
                continue;
            }
            write_sale(tx, row, &id, "", "synced", true)?;
            applied += 1;
        }
        Ok(applied)
    })
}

/// Downloads bills changed since the last cursor. Transport failures stay in the caller's hands;
/// an unactivated till is a no-op.
pub fn pull(db: &Db, config: &DesktopConfig) -> Result<usize, String> {
    if config.api_key.is_empty() || config.api_base_url.contains("not-activated") {
        return Ok(0);
    }
    let http = crate::sync::client()?;
    let mut cursor = db.local_meta("bill_pull_cursor")?.unwrap_or_default();
    let initial = cursor.is_empty();
    let mut applied = 0;
    for _ in 0..5 {
        let rows = fetch_page(&http, config, if cursor.is_empty() { "" } else { &cursor })?;
        if rows.is_empty() {
            break;
        }
        applied += remember(db, &rows)?;
        let next = rows
            .iter()
            .filter_map(|row| row.get("updated_at").and_then(|item| item.as_str()))
            .max()
            .unwrap_or("")
            .to_string();
        if !next.is_empty() && next > cursor {
            db.set_local_meta("bill_pull_cursor", &next)?;
            cursor = next;
        }
        // The first request, with no cursor, is the newest page. Later requests walk forward from the cursor.
        if initial || rows.len() < 200 {
            break;
        }
    }
    db.read(prune)?;
    Ok(applied)
}

fn fetch_page(
    http: &reqwest::blocking::Client,
    config: &DesktopConfig,
    cursor: &str,
) -> Result<Vec<Value>, String> {
    let mut url = format!(
        "{}/api/v1/sales?limit=200",
        config.api_base_url.trim_end_matches('/')
    );
    if !config.store_id.is_empty() {
        url.push_str("&branch_id=");
        url.push_str(&encode(&config.store_id));
    }
    if !cursor.is_empty() {
        url.push_str("&updated_after=");
        url.push_str(&encode(cursor));
    }
    let response = http
        .get(url)
        .headers(config.auth_headers())
        .send()
        .map_err(|err| err.to_string())?;
    if !response.status().is_success() {
        return Err(format!(
            "Bill archive sync was refused ({}).",
            response.status()
        ));
    }
    response.json().map_err(|err| err.to_string())
}

fn write_queued_sale(tx: &rusqlite::Transaction<'_>, event: &QueuedEvent) -> Result<(), String> {
    if event
        .payload
        .get("is_quote_proforma")
        .and_then(|item| item.as_bool())
        .unwrap_or(false)
    {
        return Ok(());
    }
    if event.payload.get("status").and_then(|item| item.as_str()) == Some("quote") {
        return Ok(());
    }
    let id = invoice_id(&event.id, &event.payload);
    if id.is_empty() {
        return Ok(());
    }
    let already: Option<String> = tx
        .query_row(
            "SELECT invoice_uuid FROM sales WHERE invoice_uuid = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())?;
    write_sale(tx, &event.payload, &id, &event.occurred_at, "pending", true)?;
    tx.execute(
        "UPDATE sales SET local_id = ?1 WHERE invoice_uuid = ?1",
        params![id],
    )
    .map_err(|err| err.to_string())?;
    if already.is_none() {
        draw_local_stock(tx, &event.payload)?;
    }
    mirror_outbox(
        tx,
        &event.id,
        &event.payload,
        "sale",
        &id,
        &event.occurred_at,
        "pending",
    )?;
    post_customer_credit(tx, event, &id)
}

/// Sold quantity leaves local stock in the same transaction as the bill. The catalogue pull
/// later replaces this with the server quantity, after the queued sale has been pushed.
fn draw_local_stock(tx: &rusqlite::Transaction<'_>, payload: &Value) -> Result<(), String> {
    let Some(items) = payload.get("items").and_then(Value::as_array) else {
        return Ok(());
    };
    for item in items {
        let product_id = text(item, "product_id");
        let quantity = number(item, "quantity");
        if product_id.is_empty() || quantity <= 0 {
            continue;
        }
        tx.execute(
            "UPDATE products
             SET stock_quantity = CASE WHEN stock_quantity > ?1 THEN stock_quantity - ?1 ELSE 0 END
             WHERE id = ?2 AND is_service = 0",
            params![quantity, product_id],
        )
        .map_err(|err| err.to_string())?;
        crate::stock_local::apply_sale(tx, &product_id, quantity)?;
    }
    Ok(())
}

/// A credit sale debits the customer for the sale total in the same transaction as the bill and the
/// sale outbox row. The ledger outbox uses its own id so it does not keep the sale pending.
fn post_customer_credit(
    tx: &rusqlite::Transaction<'_>,
    event: &QueuedEvent,
    invoice_id: &str,
) -> Result<(), String> {
    let amount = credit_amount(&event.payload);
    if amount <= 0 {
        return Ok(());
    }
    let customer_id = text(&event.payload, "customer_id");
    if customer_id.is_empty() {
        return Ok(());
    }
    let entry_id = format!("{invoice_id}:credit");
    let prior: i64 = tx
        .query_row(
            "SELECT COALESCE(SUM(amount), 0) FROM customer_ledger WHERE customer_id = ?1",
            params![customer_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    let inserted = tx
        .execute(
            "INSERT OR IGNORE INTO customer_ledger (
                entry_uuid, customer_id, invoice_uuid, entry_type, amount, balance_after, created_at, sync_status
             ) VALUES (?1, ?2, ?3, 'debit', ?4, ?5, ?6, 'pending')",
            params![entry_id, customer_id, invoice_id, amount, prior + amount, event.occurred_at],
        )
        .map_err(|err| err.to_string())?;
    if inserted == 0 {
        return Ok(());
    }
    let ledger_event = format!("{}:ledger", event.id);
    mirror_outbox(
        tx,
        &ledger_event,
        &event.payload,
        "customer_ledger",
        &entry_id,
        &event.occurred_at,
        "pending",
    )
}

fn credit_amount(payload: &Value) -> i64 {
    let from_tenders = payload
        .get("tenders")
        .and_then(Value::as_array)
        .map(|tenders| {
            tenders
                .iter()
                .filter(|tender| text(tender, "method") == "credit")
                .map(|tender| number(tender, "amount_cents"))
                .sum()
        })
        .unwrap_or(0);
    if from_tenders > 0 {
        return from_tenders;
    }
    if text(payload, "payment_method") == "credit" {
        number(payload, "total_cents")
    } else {
        0
    }
}

const SETTLEMENT_METHODS: [&str; 4] = ["cash", "card", "transfer", "qr"];

#[derive(Deserialize)]
pub struct BalanceSettlement {
    pub entry_id: String,
    pub customer_id: String,
    pub amount_cents: i64,
    pub method: String,
    #[serde(default)]
    pub reference: String,
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub invoice_ids: Vec<String>,
    pub occurred_at: String,
}

#[derive(Clone, Serialize)]
pub struct SettlementAllocation {
    pub invoice_uuid: String,
    pub invoice_number: String,
    pub applied_cents: i64,
    pub remaining_cents: i64,
    pub payment_status: String,
}

#[derive(Clone, Serialize)]
pub struct SettlementResult {
    pub entry_id: String,
    pub amount_cents: i64,
    pub balance_after_cents: i64,
    pub outstanding_cents: i64,
    pub allocations: Vec<SettlementAllocation>,
    pub unapplied_cents: i64,
    pub method: String,
    pub reference: String,
    pub note: String,
    pub occurred_at: String,
    pub duplicate: bool,
}

/// Clears a customer's outstanding balance in one transaction. The ledger row is append-only.
/// A repeated entry id returns the original settlement and does not post it again.
/// Receipt printing is not part of this write, so skipping a receipt cannot roll it back.
pub fn settle(
    db: &Db,
    cashier_id: &str,
    store_id: &str,
    input: &BalanceSettlement,
) -> Result<SettlementResult, String> {
    let entry_id = input.entry_id.trim();
    if !sync_key(entry_id) {
        return Err("Settlement id is not valid.".into());
    }
    let customer_id = input.customer_id.trim();
    if customer_id.is_empty() || customer_id.len() > 64 {
        return Err("Choose a customer.".into());
    }
    if input.amount_cents < 1 {
        return Err("Enter the amount received.".into());
    }
    let method = input.method.trim().to_ascii_lowercase();
    if !SETTLEMENT_METHODS.contains(&method.as_str()) {
        return Err("Choose cash, card, transfer, or QR.".into());
    }
    let occurred_at = input.occurred_at.trim();
    if occurred_at.is_empty() {
        return Err("Settlement time is missing.".into());
    }
    let reference = clip(input.reference.trim(), 120);
    let note = clip(input.note.trim(), 255);
    db.transaction(|tx| {
        if let Some(existing) = load_settlement(tx, entry_id)? {
            return Ok(existing);
        }
        if let Some(balance) = customer_balance(tx, customer_id)? {
            if balance > 0 && input.amount_cents > balance {
                return Err("Amount is more than the outstanding balance.".into());
            }
        }
        let open = open_sales(tx, customer_id)?;
        let targets = settlement_targets(&open, &input.invoice_ids);
        let mut remaining = input.amount_cents;
        let mut allocations = Vec::new();
        for sale in targets {
            if remaining == 0 {
                break;
            }
            let applied = remaining.min(sale.due);
            if applied <= 0 {
                continue;
            }
            let paid = sale.paid + applied;
            let due = sale.due - applied;
            let status = settled_status(sale.total, paid);
            tx.execute(
                "UPDATE sales SET paid_cents = ?1, due_cents = ?2, payment_status = ?3, updated_at = ?4
                 WHERE invoice_uuid = ?5",
                params![paid, due, status, occurred_at, sale.id],
            )
            .map_err(|err| err.to_string())?;
            tx.execute(
                "INSERT INTO sale_payments (payment_uuid, invoice_uuid, method, amount, reference, paid_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![format!("{entry_id}:{}", sale.id), sale.id, method, applied, reference, occurred_at],
            )
            .map_err(|err| err.to_string())?;
            allocations.push(SettlementAllocation {
                invoice_uuid: sale.id.clone(),
                invoice_number: sale.number.clone(),
                applied_cents: applied,
                remaining_cents: due,
                payment_status: status.to_string(),
            });
            remaining -= applied;
        }
        let applied_total = input.amount_cents - remaining;
        let prior: i64 = tx
            .query_row(
                "SELECT COALESCE(SUM(amount), 0) FROM customer_ledger WHERE customer_id = ?1",
                params![customer_id],
                |row| row.get(0),
            )
            .map_err(|err| err.to_string())?;
        let balance_after = prior - input.amount_cents;
        let invoice_uuid = allocations.first().map(|row| row.invoice_uuid.clone()).unwrap_or_default();
        let inserted = tx
            .execute(
                "INSERT OR IGNORE INTO customer_ledger (
                    entry_uuid, customer_id, invoice_uuid, entry_type, amount, balance_after, created_at, sync_status,
                    method, reference, note
                 ) VALUES (?1, ?2, ?3, 'credit', ?4, ?5, ?6, 'pending', ?7, ?8, ?9)",
                params![
                    entry_id,
                    customer_id,
                    invoice_uuid,
                    -input.amount_cents,
                    balance_after,
                    occurred_at,
                    method,
                    reference,
                    note
                ],
            )
            .map_err(|err| err.to_string())?;
        if inserted == 0 {
            return load_settlement(tx, entry_id)?.ok_or_else(|| "Settlement was already recorded.".to_string());
        }
        let outstanding = apply_customer_totals(tx, customer_id, input.amount_cents, applied_total)?;
        let payload = serde_json::json!({
            "id": entry_id,
            "customer_id": customer_id,
            "amount_cents": input.amount_cents,
            "method": method,
            "reference": reference,
            "note": note,
            "invoice_ids": input.invoice_ids,
            "cashier_id": cashier_id,
            "store_id": store_id,
        });
        let event_id = entry_id.to_string();
        insert_events(
            tx,
            &format!("ledger-{entry_id}"),
            &[QueuedEvent {
                id: event_id.clone(),
                idempotency_key: event_id.clone(),
                entity_type: "customer_ledger".into(),
                operation: "upsert".into(),
                payload: payload.clone(),
                occurred_at: occurred_at.to_string(),
            }],
        )?;
        mirror_outbox(tx, &event_id, &payload, "customer_ledger", entry_id, occurred_at, "pending")?;
        Ok(SettlementResult {
            entry_id: entry_id.to_string(),
            amount_cents: input.amount_cents,
            balance_after_cents: balance_after,
            outstanding_cents: outstanding.unwrap_or(balance_after),
            allocations,
            unapplied_cents: remaining,
            method,
            reference,
            note,
            occurred_at: occurred_at.to_string(),
            duplicate: false,
        })
    })
}

pub fn pending_settlements(db: &Db, customer_id: &str) -> Result<Vec<SettlementResult>, String> {
    db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT entry_uuid FROM customer_ledger
                 WHERE customer_id = ?1 AND entry_type = 'credit' AND sync_status != 'synced'
                 ORDER BY created_at",
            )
            .map_err(|err| err.to_string())?;
        let ids = statement
            .query_map(params![customer_id], |row| row.get::<_, String>(0))
            .map_err(|err| err.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|err| err.to_string())?;
        drop(statement);
        ids.into_iter()
            .map(|id| {
                load_settlement(conn, &id)?.ok_or_else(|| "Settlement row is missing.".to_string())
            })
            .collect()
    })
}

struct OpenSale {
    id: String,
    number: String,
    total: i64,
    paid: i64,
    due: i64,
}

fn settlement_targets<'a>(open: &'a [OpenSale], invoice_ids: &[String]) -> Vec<&'a OpenSale> {
    if invoice_ids.is_empty() {
        return open.iter().collect();
    }
    invoice_ids
        .iter()
        .filter_map(|id| open.iter().find(|sale| sale.id == *id))
        .collect()
}

fn settled_status(total: i64, paid: i64) -> &'static str {
    if total <= 0 || paid >= total {
        "PAID"
    } else if paid > 0 {
        "PARTIAL"
    } else {
        "ON_ACCOUNT_UNPAID"
    }
}

fn open_sales(conn: &Connection, customer_id: &str) -> Result<Vec<OpenSale>, String> {
    let mut statement = conn
        .prepare(
            "SELECT invoice_uuid, invoice_number, grand_total, paid_cents, due_cents
             FROM sales
             WHERE customer_id = ?1 AND due_cents > 0
               AND status NOT IN ('voided', 'cancelled', 'quote')
             ORDER BY created_at, invoice_uuid",
        )
        .map_err(|err| err.to_string())?;
    let rows = statement
        .query_map(params![customer_id], |row| {
            Ok(OpenSale {
                id: row.get(0)?,
                number: row.get(1)?,
                total: row.get(2)?,
                paid: row.get(3)?,
                due: row.get(4)?,
            })
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    Ok(rows)
}

fn customer_balance(conn: &Connection, customer_id: &str) -> Result<Option<i64>, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT payload FROM customers WHERE id = ?1",
            params![customer_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())?;
    let Some(raw) = raw else {
        return Ok(None);
    };
    let value: Value = serde_json::from_str(&raw).unwrap_or(Value::Null);
    Ok(Some(
        value
            .get("current_balance_cents")
            .and_then(Value::as_i64)
            .unwrap_or(0),
    ))
}

/// Lowers outstanding and raises paid. Returns the stored outstanding after the write.
fn apply_customer_totals(
    conn: &Connection,
    customer_id: &str,
    amount: i64,
    applied: i64,
) -> Result<Option<i64>, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT payload FROM customers WHERE id = ?1",
            params![customer_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())?;
    let Some(raw) = raw else {
        return Ok(None);
    };
    let mut value: Value = serde_json::from_str(&raw).unwrap_or(Value::Null);
    let Some(object) = value.as_object_mut() else {
        return Ok(None);
    };
    let balance = object
        .get("current_balance_cents")
        .and_then(Value::as_i64)
        .unwrap_or(0)
        - amount;
    let limit = object
        .get("credit_limit_cents")
        .and_then(Value::as_i64)
        .unwrap_or(0);
    let paid = object
        .get("paid_cents")
        .and_then(Value::as_i64)
        .unwrap_or(0)
        + applied;
    let open: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM sales WHERE customer_id = ?1 AND due_cents > 0 AND status NOT IN ('voided', 'cancelled', 'quote')",
            params![customer_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    let local_sales: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM sales WHERE customer_id = ?1",
            params![customer_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    object.insert("current_balance_cents".into(), Value::from(balance));
    object.insert(
        "available_credit_cents".into(),
        Value::from(limit - balance),
    );
    object.insert("paid_cents".into(), Value::from(paid));
    object.insert(
        "balance_includes_pending_settlements".into(),
        Value::from(true),
    );
    if local_sales > 0 {
        object.insert("open_invoice_count".into(), Value::from(open));
    }
    let encoded = serde_json::to_string(&value).map_err(|err| err.to_string())?;
    conn.execute(
        "UPDATE customers SET payload = ?1 WHERE id = ?2",
        params![encoded, customer_id],
    )
    .map_err(|err| err.to_string())?;
    Ok(Some(balance))
}

fn load_settlement(conn: &Connection, entry_id: &str) -> Result<Option<SettlementResult>, String> {
    let row: Option<(i64, i64, String, String, String, String)> = conn
        .query_row(
            "SELECT amount, balance_after, method, reference, note, created_at
             FROM customer_ledger WHERE entry_uuid = ?1",
            params![entry_id],
            |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get(3)?,
                    row.get(4)?,
                    row.get(5)?,
                ))
            },
        )
        .optional()
        .map_err(|err| err.to_string())?;
    let Some((amount, balance_after, method, reference, note, occurred_at)) = row else {
        return Ok(None);
    };
    let mut statement = conn
        .prepare(
            "SELECT p.invoice_uuid, COALESCE(s.invoice_number, ''), p.amount, COALESCE(s.due_cents, 0), COALESCE(s.payment_status, '')
             FROM sale_payments p
             LEFT JOIN sales s ON s.invoice_uuid = p.invoice_uuid
             WHERE instr(p.payment_uuid, ?1) = 1
             ORDER BY p.payment_uuid",
        )
        .map_err(|err| err.to_string())?;
    let allocations = statement
        .query_map(params![format!("{entry_id}:")], |row| {
            Ok(SettlementAllocation {
                invoice_uuid: row.get(0)?,
                invoice_number: row.get(1)?,
                applied_cents: row.get(2)?,
                remaining_cents: row.get(3)?,
                payment_status: row.get(4)?,
            })
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(statement);
    let amount_cents = -amount;
    let applied: i64 = allocations.iter().map(|row| row.applied_cents).sum();
    let outstanding =
        customer_balance(conn, &customer_of(conn, entry_id)?)?.unwrap_or(balance_after);
    Ok(Some(SettlementResult {
        entry_id: entry_id.to_string(),
        amount_cents,
        balance_after_cents: balance_after,
        outstanding_cents: outstanding,
        unapplied_cents: amount_cents - applied,
        allocations,
        method,
        reference,
        note,
        occurred_at,
        duplicate: true,
    }))
}

fn customer_of(conn: &Connection, entry_id: &str) -> Result<String, String> {
    conn.query_row(
        "SELECT customer_id FROM customer_ledger WHERE entry_uuid = ?1",
        params![entry_id],
        |row| row.get(0),
    )
    .map_err(|err| err.to_string())
}

fn sync_key(value: &str) -> bool {
    let len = value.len();
    (8..=128).contains(&len)
        && value
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, ':' | '_' | '.' | '-'))
}

fn clip(value: &str, max: usize) -> String {
    value.chars().take(max).collect()
}

fn write_sale(
    tx: &rusqlite::Transaction<'_>,
    payload: &Value,
    invoice_id: &str,
    occurred_at: &str,
    sync_status: &str,
    replace: bool,
) -> Result<(), String> {
    if !replace {
        let existing: Option<String> = tx
            .query_row(
                "SELECT invoice_uuid FROM sales WHERE invoice_uuid = ?1",
                params![invoice_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())?;
        if existing.is_some() {
            return Ok(());
        }
    }
    let items = payload.get("items").and_then(|item| item.as_array());
    let mut discount = 0;
    if let Some(items) = items {
        for item in items {
            discount += number(item, "discount_cents") + number(item, "manual_discount_cents");
        }
    }
    let total = number(payload, "total_cents");
    let (paid, due, method) = payments_of(payload, total);
    let payment_status = payload
        .get("payment_status")
        .and_then(|item| item.as_str())
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            if due == 0 {
                "PAID".to_string()
            } else if paid > 0 {
                "PARTIAL".to_string()
            } else {
                "ON_ACCOUNT_UNPAID".to_string()
            }
        });
    let customer_id = text(payload, "customer_id");
    let customer_name = named_customer(tx, payload, &customer_id);
    let created_at = first_text(payload, &["sold_at", "created_at", "occurred_at"])
        .filter(|value| !value.is_empty())
        .or_else(|| {
            let stamp = occurred_at.trim();
            if stamp.is_empty() {
                None
            } else {
                Some(stamp.to_string())
            }
        })
        .unwrap_or_else(|| "1970-01-01T00:00:00Z".to_string());
    let updated_at = first_text(payload, &["updated_at"]).unwrap_or_else(|| created_at.clone());
    let status = local_status(text(payload, "status").as_str());
    if replace {
        tx.execute(
            "DELETE FROM sale_items WHERE invoice_uuid = ?1",
            params![invoice_id],
        )
        .map_err(|err| err.to_string())?;
        tx.execute(
            "DELETE FROM sale_payments WHERE invoice_uuid = ?1",
            params![invoice_id],
        )
        .map_err(|err| err.to_string())?;
    }
    tx.execute(
        "INSERT INTO sales (
            invoice_uuid, invoice_number, branch_id, tenant_id, customer_id, customer_name,
            subtotal, tax_total, discount_total, grand_total, payment_method, payment_status,
            status, created_by_user_id, created_at, sync_status, currency, channel, paid_cents, due_cents, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)
         ON CONFLICT(invoice_uuid) DO UPDATE SET
            invoice_number = excluded.invoice_number,
            branch_id = excluded.branch_id,
            tenant_id = excluded.tenant_id,
            customer_id = excluded.customer_id,
            customer_name = excluded.customer_name,
            subtotal = excluded.subtotal,
            tax_total = excluded.tax_total,
            discount_total = excluded.discount_total,
            grand_total = excluded.grand_total,
            payment_method = excluded.payment_method,
            payment_status = excluded.payment_status,
            status = excluded.status,
            created_by_user_id = excluded.created_by_user_id,
            created_at = excluded.created_at,
            sync_status = excluded.sync_status,
            currency = excluded.currency,
            channel = excluded.channel,
            paid_cents = excluded.paid_cents,
            due_cents = excluded.due_cents,
            updated_at = excluded.updated_at",
        params![
            invoice_id,
            text(payload, "invoice_number"),
            text(payload, "store_id"),
            text(payload, "tenant_id"),
            customer_id,
            customer_name,
            number(payload, "subtotal_cents"),
            number(payload, "tax_cents"),
            discount,
            total,
            if method.is_empty() { text(payload, "payment_method") } else { method.clone() },
            payment_status,
            status,
            text(payload, "cashier_id"),
            created_at,
            sync_status,
            text(payload, "currency"),
            {
                let channel = text(payload, "sale_type");
                if channel.is_empty() { "RETAIL".to_string() } else { channel }
            },
            if payload.get("amount_paid_cents").is_some() { number(payload, "amount_paid_cents") } else { paid },
            if payload.get("due_balance_cents").is_some() { number(payload, "due_balance_cents") } else { due },
            updated_at,
        ],
    )
    .map_err(|err| err.to_string())?;
    if let Some(items) = items {
        for (index, item) in items.iter().enumerate() {
            let item_id = {
                let id = text(item, "id");
                if id.is_empty() {
                    format!("{invoice_id}:{index}")
                } else {
                    id
                }
            };
            let product_id = text(item, "product_id");
            tx.execute(
                "INSERT INTO sale_items (
                    item_uuid, invoice_uuid, product_id, product_name, qty, unit_price, tax_amount, line_total, price_option_id
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    item_id,
                    invoice_id,
                    product_id,
                    line_name(tx, item, &product_id),
                    number(item, "quantity"),
                    number(item, "unit_price_cents"),
                    number(item, "tax_cents"),
                    number(item, "line_total_cents"),
                    text(item, "price_option_id"),
                ],
            )
            .map_err(|err| err.to_string())?;
        }
    }
    let tenders = payload.get("tenders").and_then(|item| item.as_array());
    if let Some(tenders) = tenders {
        for (index, tender) in tenders.iter().enumerate() {
            tx.execute(
                "INSERT INTO sale_payments (payment_uuid, invoice_uuid, method, amount, reference, paid_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    format!("{invoice_id}:pay:{index}"),
                    invoice_id,
                    text(tender, "method"),
                    number(tender, "amount_cents"),
                    text(tender, "reference"),
                    created_at,
                ],
            )
            .map_err(|err| err.to_string())?;
        }
    } else if !text(payload, "payment_method").is_empty() {
        tx.execute(
            "INSERT INTO sale_payments (payment_uuid, invoice_uuid, method, amount, reference, paid_at)
             VALUES (?1, ?2, ?3, ?4, '', ?5)",
            params![format!("{invoice_id}:pay:0"), invoice_id, text(payload, "payment_method"), total, created_at],
        )
        .map_err(|err| err.to_string())?;
    }
    Ok(())
}

fn mirror_outbox(
    tx: &rusqlite::Transaction<'_>,
    event_id: &str,
    payload: &Value,
    entity_type: &str,
    entity_uuid: &str,
    created_at: &str,
    sync_status: &str,
) -> Result<(), String> {
    let event_uuid = if event_id.is_empty() {
        entity_uuid.to_string()
    } else {
        event_id.to_string()
    };
    let mut outbound = payload.clone();
    if entity_type == "sale" || entity_type == "sale_return" || entity_type == "customer_ledger" {
        crate::db::normalize_outbound_payment(&mut outbound);
    }
    let encoded = serde_json::to_string(&outbound).map_err(|err| err.to_string())?;
    let actor = text(payload, "cashier_id");
    let branch = text(payload, "store_id");
    tx.execute(
        "INSERT OR IGNORE INTO sync_outbox (
            event_uuid, branch_id, user_id, entity_type, entity_uuid, action, payload_json, created_at, sync_status, retry_count
         ) VALUES (?1, ?2, ?3, ?4, ?5, 'upsert', ?6, ?7, ?8, 0)",
        params![event_uuid, branch, actor, entity_type, entity_uuid, encoded, created_at, sync_status],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn blocked(tx: &rusqlite::Transaction<'_>, invoice_id: &str) -> Result<bool, String> {
    let status: Option<String> = tx
        .query_row(
            "SELECT sync_status FROM sales WHERE invoice_uuid = ?1",
            params![invoice_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())?;
    if status.as_deref().is_some_and(|value| value != "synced") {
        return Ok(true);
    }
    let open: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM sync_outbox WHERE entity_uuid = ?1 AND sync_status != 'synced'",
            params![invoice_id],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    Ok(open > 0)
}

fn backfill(conn: &Connection) -> Result<(), String> {
    let mut statement = conn
        .prepare(
            "SELECT id, entity_type, payload, occurred_at, status FROM sync_queue
             WHERE entity_type IN ('sale', 'sale_return') AND status != 'rejected'
             ORDER BY CASE entity_type WHEN 'sale' THEN 0 ELSE 1 END, created_at",
        )
        .map_err(|err| err.to_string())?;
    let rows = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(statement);
    let tx = conn
        .unchecked_transaction()
        .map_err(|err| err.to_string())?;
    for (id, entity, payload, occurred_at, status) in rows {
        let value: Value = serde_json::from_str(&payload).unwrap_or(Value::Null);
        let sync_status = if status == "synced" {
            "synced"
        } else {
            "pending"
        };
        if entity == "sale" {
            let invoice = invoice_id(&id, &value);
            write_sale(&tx, &value, &invoice, &occurred_at, sync_status, false)?;
            mirror_outbox(
                &tx,
                &id,
                &value,
                "sale",
                &invoice,
                &occurred_at,
                sync_status,
            )?;
        } else {
            record_return(&tx, &id, &value, &occurred_at, sync_status)?;
        }
    }
    tx.commit().map_err(|err| err.to_string())
}

fn kpis(conn: &Connection, branch_id: &str, from: &str, to: &str) -> Result<BillKpis, String> {
    let (count, sales_cents, returns, cancelled, currency): (i64, i64, i64, i64, String) = conn
        .query_row(
            "SELECT
                COUNT(*),
                COALESCE(SUM(CASE WHEN status NOT IN ('voided', 'cancelled') THEN grand_total ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN status IN ('refunded', 'returned', 'partially_refunded', 'partially_returned') THEN 1 ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN status IN ('voided', 'cancelled') THEN 1 ELSE 0 END), 0),
                COALESCE(MAX(currency), '')
             FROM sales
             WHERE (?1 = '' OR branch_id = ?1 OR branch_id = '')
               AND (?2 = '' OR substr(created_at, 1, 10) >= ?2)
               AND (?3 = '' OR substr(created_at, 1, 10) <= ?3)",
            params![branch_id, from, to],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?)),
        )
        .map_err(|err| err.to_string())?;
    Ok(BillKpis {
        count,
        sales_cents,
        returns,
        cancelled,
        currency,
    })
}

fn list_bills(
    conn: &Connection,
    branch_id: &str,
    from: &str,
    to: &str,
    query: &str,
) -> Result<Vec<LocalBill>, String> {
    let pattern = like_pattern(query);
    let mut statement = conn
        .prepare(
            "SELECT invoice_uuid, invoice_number, customer_id, customer_name, subtotal, tax_total, discount_total,
                    grand_total, payment_method, payment_status, status, created_by_user_id, created_at, sync_status,
                    currency, channel, paid_cents, due_cents
             FROM sales
             WHERE (?1 = '' OR branch_id = ?1 OR branch_id = '')
               AND (?2 = '' OR substr(created_at, 1, 10) >= ?2)
               AND (?3 = '' OR substr(created_at, 1, 10) <= ?3)
               AND (?4 = ''
                    OR LOWER(invoice_number) LIKE ?5 ESCAPE '\\'
                    OR LOWER(customer_name) LIKE ?5 ESCAPE '\\'
                    OR invoice_uuid IN (SELECT invoice_uuid FROM sale_items WHERE LOWER(product_name) LIKE ?5 ESCAPE '\\'))
             ORDER BY created_at DESC
             LIMIT 2000",
        )
        .map_err(|err| err.to_string())?;
    let rows = statement
        .query_map(params![branch_id, from, to, query.trim(), pattern], |row| {
            Ok(Header {
                id: row.get(0)?,
                invoice_number: row.get(1)?,
                customer_id: row.get(2)?,
                customer_name: row.get(3)?,
                subtotal: row.get(4)?,
                tax: row.get(5)?,
                discount: row.get(6)?,
                total: row.get(7)?,
                payment_method: row.get(8)?,
                payment_status: row.get(9)?,
                status: row.get(10)?,
                cashier_id: row.get(11)?,
                created_at: row.get(12)?,
                sync_status: row.get(13)?,
                currency: row.get(14)?,
                channel: row.get(15)?,
                paid: row.get(16)?,
                due: row.get(17)?,
            })
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(statement);
    let mut bills = Vec::with_capacity(rows.len());
    for header in rows {
        bills.push(assemble(conn, header)?);
    }
    Ok(bills)
}

struct Header {
    id: String,
    invoice_number: String,
    customer_id: String,
    customer_name: String,
    subtotal: i64,
    tax: i64,
    discount: i64,
    total: i64,
    payment_method: String,
    payment_status: String,
    status: String,
    cashier_id: String,
    created_at: String,
    sync_status: String,
    currency: String,
    channel: String,
    paid: i64,
    due: i64,
}

fn assemble(conn: &Connection, header: Header) -> Result<LocalBill, String> {
    let mut items_stmt = conn
        .prepare(
            "SELECT product_name, qty, unit_price, tax_amount, line_total FROM sale_items WHERE invoice_uuid = ?1 ORDER BY rowid",
        )
        .map_err(|err| err.to_string())?;
    let items = items_stmt
        .query_map(params![header.id], |row| {
            Ok(LocalItem {
                description: row.get(0)?,
                quantity: row.get(1)?,
                unit_price_cents: row.get(2)?,
                tax_cents: row.get(3)?,
                line_total_cents: row.get(4)?,
            })
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(items_stmt);
    let mut pay_stmt = conn
        .prepare("SELECT method, amount, reference FROM sale_payments WHERE invoice_uuid = ?1 ORDER BY rowid")
        .map_err(|err| err.to_string())?;
    let tenders = pay_stmt
        .query_map(params![header.id], |row| {
            Ok(LocalTender {
                method: row.get(0)?,
                amount_cents: row.get(1)?,
                reference: row.get(2)?,
            })
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    Ok(LocalBill {
        id: header.id.clone(),
        cashier_id: header.cashier_id,
        status: header.status,
        currency: header.currency,
        payment_method: header.payment_method,
        subtotal_cents: header.subtotal,
        tax_cents: header.tax,
        total_cents: header.total,
        discount_cents: header.discount,
        client_sale_id: header.id.clone(),
        invoice_number: header.invoice_number,
        items,
        sale_type: header.channel,
        customer_id: if header.customer_id.is_empty() {
            None
        } else {
            Some(header.customer_id)
        },
        customer_name: header.customer_name,
        payment_status: header.payment_status,
        amount_paid_cents: header.paid,
        due_balance_cents: header.due,
        tenders,
        created_at: header.created_at,
        sync_status: header.sync_status,
    })
}

fn prune(conn: &Connection) -> Result<(), String> {
    let cutoff = conn
        .query_row(
            "SELECT strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1)",
            params![RETENTION_DAYS],
            |row| row.get::<_, String>(0),
        )
        .map_err(|err| err.to_string())?;
    conn.execute(
        "DELETE FROM sale_items WHERE invoice_uuid IN (
            SELECT invoice_uuid FROM sales WHERE sync_status = 'synced' AND created_at < ?1
         )",
        params![cutoff],
    )
    .map_err(|err| err.to_string())?;
    conn.execute(
        "DELETE FROM sale_payments WHERE invoice_uuid IN (
            SELECT invoice_uuid FROM sales WHERE sync_status = 'synced' AND created_at < ?1
         )",
        params![cutoff],
    )
    .map_err(|err| err.to_string())?;
    conn.execute(
        "DELETE FROM sales WHERE sync_status = 'synced' AND created_at < ?1",
        params![cutoff],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn local_status(raw: &str) -> String {
    match raw {
        "" => "completed".to_string(),
        other => other.to_string(),
    }
}

fn invoice_id(event_id: &str, payload: &Value) -> String {
    let id = text(payload, "id");
    if !id.is_empty() {
        return id;
    }
    let client = text(payload, "client_sale_id");
    if !client.is_empty() {
        return client;
    }
    event_id.to_string()
}

fn payments_of(payload: &Value, total: i64) -> (i64, i64, String) {
    let Some(tenders) = payload.get("tenders").and_then(|item| item.as_array()) else {
        return (total, 0, text(payload, "payment_method"));
    };
    let mut paid = 0;
    let mut on_account = 0;
    let mut method = String::new();
    for tender in tenders {
        let amount = number(tender, "amount_cents");
        let name = text(tender, "method");
        if method.is_empty() {
            method = name.clone();
        }
        if name == "on_account" || name == "credit" {
            on_account += amount;
        } else {
            paid += amount;
        }
    }
    let due = if on_account > 0 {
        on_account
    } else {
        (total - paid).max(0)
    };
    (paid, due, method)
}

fn named_customer(tx: &rusqlite::Transaction<'_>, payload: &Value, customer_id: &str) -> String {
    let explicit = first_text(payload, &["customer_name", "name"]).unwrap_or_default();
    if !explicit.is_empty() {
        return explicit;
    }
    if customer_id.is_empty() {
        return String::new();
    }
    let stored: Option<String> = tx
        .query_row(
            "SELECT payload FROM customers WHERE id = ?1",
            params![customer_id],
            |row| row.get(0),
        )
        .optional()
        .ok()
        .flatten();
    stored
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|value| first_text(&value, &["name", "company_name"]))
        .unwrap_or_default()
}

fn line_name(tx: &rusqlite::Transaction<'_>, item: &Value, product_id: &str) -> String {
    let described = text(item, "description");
    if !described.is_empty() {
        return described;
    }
    if product_id.is_empty() {
        return "Item".to_string();
    }
    tx.query_row(
        "SELECT name FROM products WHERE id = ?1",
        params![product_id],
        |row| row.get::<_, String>(0),
    )
    .optional()
    .ok()
    .flatten()
    .filter(|name| !name.trim().is_empty())
    .unwrap_or_else(|| "Item".to_string())
}

fn text(value: &Value, key: &str) -> String {
    value
        .get(key)
        .and_then(|item| item.as_str())
        .unwrap_or("")
        .trim()
        .to_string()
}

fn first_text(value: &Value, keys: &[&str]) -> Option<String> {
    keys.iter()
        .map(|key| text(value, key))
        .find(|value| !value.is_empty())
}

fn number(value: &Value, key: &str) -> i64 {
    match value.get(key) {
        Some(Value::Number(number)) => number
            .as_i64()
            .or_else(|| number.as_f64().map(|value| value.round() as i64))
            .unwrap_or(0),
        _ => 0,
    }
}

fn like_pattern(query: &str) -> String {
    let escaped = query
        .trim()
        .to_lowercase()
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    format!("%{escaped}%")
}

fn encode(value: &str) -> String {
    let mut out = String::new();
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::QueuedEvent;

    #[test]
    fn a_sale_is_readable_before_it_syncs_and_a_pull_cannot_overwrite_it() {
        let path =
            std::env::temp_dir().join(format!("axiz-bills-{}-{}.db", std::process::id(), line!()));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.enqueue(
            "batch-sale",
            &[QueuedEvent {
                id: "evt-1".into(),
                idempotency_key: "sale-1".into(),
                entity_type: "sale".into(),
                operation: "upsert".into(),
                occurred_at: "2026-11-28T10:00:00Z".into(),
                payload: serde_json::json!({
                    "id": "inv-1",
                    "store_id": "branch-1",
                    "cashier_id": "cashier-1",
                    "currency": "AED",
                    "payment_method": "cash",
                    "subtotal_cents": 1000,
                    "tax_cents": 50,
                    "total_cents": 1050,
                    "invoice_number": "BAY-1",
                    "customer_name": "Noura",
                    "items": [{
                        "id": "line-1",
                        "product_id": "prod-1",
                        "description": "Oat milk",
                        "quantity": 2,
                        "unit_price_cents": 500,
                        "tax_cents": 50,
                        "line_total_cents": 1050
                    }],
                    "tenders": [{"method": "cash", "amount_cents": 1050, "reference": "RCPT"}]
                }),
            }],
        )
        .unwrap();
        let first = page(&db, "branch-1", "2026-11-01", "2026-11-30", "oat").unwrap();
        assert_eq!(first.kpis.count, 1);
        assert_eq!(first.kpis.sales_cents, 1050);
        assert_eq!(first.bills.len(), 1);
        assert_eq!(first.bills[0].sync_status, "pending");
        assert_eq!(first.bills[0].items[0].description, "Oat milk");
        assert_eq!(first.bills[0].tenders[0].reference, "RCPT");
        let remote = serde_json::json!({
            "id": "inv-1",
            "store_id": "branch-1",
            "cashier_id": "cashier-1",
            "status": "completed",
            "currency": "AED",
            "payment_method": "card",
            "subtotal_cents": 1,
            "tax_cents": 0,
            "total_cents": 1,
            "invoice_number": "BAY-1",
            "items": [],
            "created_at": "2026-11-28T10:00:00Z",
            "updated_at": "2026-11-28T12:00:00Z"
        });
        assert_eq!(remember(&db, &[remote.clone()]).unwrap(), 0);
        assert_eq!(
            page(&db, "branch-1", "", "", "").unwrap().bills[0].total_cents,
            1050
        );
        db.mark_batch("batch-sale", "synced", None).unwrap();
        assert_eq!(
            page(&db, "", "", "", "").unwrap().bills[0].sync_status,
            "synced"
        );
        assert_eq!(remember(&db, &[remote]).unwrap(), 1);
        assert_eq!(page(&db, "", "", "", "").unwrap().bills[0].total_cents, 1);
        db.transaction(|tx| {
            tx.execute(
                "UPDATE sales SET created_at = '2020-01-01T00:00:00Z' WHERE invoice_uuid = 'inv-1'",
                [],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        db.enqueue(
            "batch-old",
            &[QueuedEvent {
                id: "evt-old".into(),
                idempotency_key: "sale-old".into(),
                entity_type: "sale".into(),
                operation: "upsert".into(),
                occurred_at: "2020-01-02T00:00:00Z".into(),
                payload: serde_json::json!({
                    "id": "inv-old",
                    "invoice_number": "OLD-1",
                    "total_cents": 20,
                    "currency": "AED",
                    "sold_at": "2020-01-02T00:00:00Z"
                }),
            }],
        )
        .unwrap();
        let kept = page(&db, "", "", "", "").unwrap();
        assert!(kept.bills.iter().any(|bill| bill.id == "inv-old"));
        assert!(kept.bills.iter().all(|bill| bill.id != "inv-1"));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn a_credit_sale_debits_the_customer_in_the_same_transaction() {
        let path =
            std::env::temp_dir().join(format!("axiz-credit-{}-{}.db", std::process::id(), line!()));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.enqueue(
            "batch-credit",
            &[QueuedEvent {
                id: "evt-credit".into(),
                idempotency_key: "sale-credit".into(),
                entity_type: "sale".into(),
                operation: "upsert".into(),
                occurred_at: "2026-11-29T12:00:00Z".into(),
                payload: serde_json::json!({
                    "id": "inv-credit",
                    "store_id": "branch-1",
                    "cashier_id": "cashier-1",
                    "customer_id": "cust-1",
                    "currency": "AED",
                    "payment_method": "credit",
                    "subtotal_cents": 2000,
                    "tax_cents": 100,
                    "total_cents": 2100,
                    "invoice_number": "CR-1",
                    "items": [{
                        "id": "line-1",
                        "product_id": "prod-1",
                        "description": "Shawarma",
                        "quantity": 1,
                        "unit_price_cents": 2000,
                        "tax_cents": 100,
                        "line_total_cents": 2100
                    }],
                    "tenders": [{"method": "credit", "amount_cents": 2100, "reference": ""}]
                }),
            }],
        )
        .unwrap();
        let bill = page(&db, "branch-1", "", "", "shawarma").unwrap();
        assert_eq!(bill.bills.len(), 1);
        assert_eq!(bill.bills[0].payment_method, "credit");
        assert_eq!(bill.bills[0].amount_paid_cents, 0);
        assert_eq!(bill.bills[0].sync_status, "pending");
        db.read(|conn| {
            let (amount, balance, status): (i64, i64, String) = conn
                .query_row(
                    "SELECT amount, balance_after, sync_status FROM customer_ledger WHERE entry_uuid = 'inv-credit:credit'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(amount, 2100);
            assert_eq!(balance, 2100);
            assert_eq!(status, "pending");
            let queued: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'sale' AND status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            let ledger_outbox: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_outbox WHERE entity_type = 'customer_ledger' AND entity_uuid = 'inv-credit:credit' AND sync_status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            let sale_outbox: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_outbox WHERE entity_type = 'sale' AND entity_uuid = 'inv-credit' AND sync_status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(queued, 1);
            assert_eq!(ledger_outbox, 1);
            assert_eq!(sale_outbox, 1);
            let queued_payload: String = conn
                .query_row(
                    "SELECT payload FROM sync_queue WHERE entity_type = 'sale'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert!(queued_payload.contains("\"on_account\""));
            assert!(!queued_payload.contains("\"credit\""));
            let outbox_payload: String = conn
                .query_row(
                    "SELECT payload_json FROM sync_outbox WHERE entity_type = 'sale'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert!(outbox_payload.contains("\"on_account\""));
            assert!(!outbox_payload.contains("\"credit\""));
            let local_method: String = conn
                .query_row("SELECT payment_method FROM sales WHERE invoice_uuid = 'inv-credit'", [], |row| row.get(0))
                .map_err(|err| err.to_string())?;
            assert_eq!(local_method, "credit");
            Ok(())
        })
        .unwrap();
        db.mark_batch("batch-credit", "synced", None).unwrap();
        db.read(|conn| {
            let status: String = conn
                .query_row(
                    "SELECT sync_status FROM customer_ledger WHERE entry_uuid = 'inv-credit:credit'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(status, "synced");
            Ok(())
        })
        .unwrap();
        let _ = std::fs::remove_file(&path);
    }

    fn settlement_db(name: &str) -> (Db, std::path::PathBuf) {
        let path =
            std::env::temp_dir().join(format!("axiz-{name}-{}-{}.db", std::process::id(), line!()));
        let _ = std::fs::remove_file(&path);
        (Db::open(&path).expect("database"), path)
    }

    fn seed_customer(db: &Db, id: &str, balance: i64) {
        let payload = serde_json::json!({
            "id": id,
            "name": "Walk In",
            "current_balance_cents": balance,
            "credit_limit_cents": 0,
            "paid_cents": 0,
            "open_invoice_count": 1
        });
        db.transaction(|tx| {
            tx.execute(
                "INSERT INTO customers (id, search_text, customer_type, payload, fetched_at, local_only)
                 VALUES (?1, 'walk in', 'RETAIL', ?2, 0, 0)",
                params![id, payload.to_string()],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
    }

    fn seed_invoice(db: &Db, id: &str, number: &str, customer: &str, total: i64, at: &str) {
        db.transaction(|tx| {
            tx.execute(
                "INSERT INTO sales (
                    invoice_uuid, invoice_number, branch_id, tenant_id, customer_id, customer_name,
                    subtotal, tax_total, discount_total, grand_total, payment_method, payment_status,
                    status, created_by_user_id, created_at, sync_status, currency, channel, paid_cents, due_cents, updated_at
                 ) VALUES (?1, ?2, 'branch-1', '', ?3, 'Walk In', ?4, 0, 0, ?4, 'credit', 'ON_ACCOUNT_UNPAID',
                           'completed', 'cashier', ?5, 'synced', 'AED', 'RETAIL', 0, ?4, ?5)",
                params![id, number, customer, total, at],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
    }

    fn settlement(entry_id: &str, amount: i64, invoices: &[&str]) -> BalanceSettlement {
        BalanceSettlement {
            entry_id: entry_id.into(),
            customer_id: "cust-1".into(),
            amount_cents: amount,
            method: "cash".into(),
            reference: "RCPT-1".into(),
            note: "counter".into(),
            invoice_ids: invoices.iter().map(|id| (*id).to_string()).collect(),
            occurred_at: "2026-11-29T15:00:00Z".into(),
        }
    }

    #[test]
    fn full_balance_clearing_pays_every_open_invoice_and_queues_sync() {
        let (db, path) = settlement_db("full-clear");
        seed_customer(&db, "cust-1", 6720);
        seed_invoice(
            &db,
            "inv-a",
            "INV-A",
            "cust-1",
            3000,
            "2026-11-01T08:00:00Z",
        );
        seed_invoice(
            &db,
            "inv-b",
            "INV-B",
            "cust-1",
            3720,
            "2026-11-02T08:00:00Z",
        );
        let posted = settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-full-0001", 6720, &[]),
        )
        .unwrap();
        assert!(!posted.duplicate);
        assert_eq!(posted.unapplied_cents, 0);
        assert_eq!(posted.outstanding_cents, 0);
        assert_eq!(posted.allocations.len(), 2);
        assert!(posted
            .allocations
            .iter()
            .all(|row| row.payment_status == "PAID" && row.remaining_cents == 0));
        let again = settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-full-0001", 6720, &[]),
        )
        .unwrap();
        assert!(again.duplicate);
        assert_eq!(again.outstanding_cents, 0);
        db.read(|conn| {
            let (due, status): (i64, String) = conn
                .query_row("SELECT SUM(due_cents), MAX(payment_status) FROM sales WHERE customer_id = 'cust-1'", [], |row| {
                    Ok((row.get(0)?, row.get(1)?))
                })
                .map_err(|err| err.to_string())?;
            assert_eq!(due, 0);
            assert_eq!(status, "PAID");
            let ledger: i64 = conn
                .query_row("SELECT COUNT(*) FROM customer_ledger WHERE entry_uuid = 'settle-full-0001'", [], |row| row.get(0))
                .map_err(|err| err.to_string())?;
            let queued: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE entity_type = 'customer_ledger' AND id = 'settle-full-0001'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            let outbox: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_outbox WHERE entity_type = 'customer_ledger' AND entity_uuid = 'settle-full-0001' AND sync_status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(ledger, 1);
            assert_eq!(queued, 1);
            assert_eq!(outbox, 1);
            let payload: String = conn
                .query_row("SELECT payload FROM customers WHERE id = 'cust-1'", [], |row| row.get(0))
                .map_err(|err| err.to_string())?;
            let value: serde_json::Value = serde_json::from_str(&payload).unwrap();
            assert_eq!(value["current_balance_cents"], 0);
            assert_eq!(value["paid_cents"], 6720);
            assert_eq!(value["open_invoice_count"], 0);
            Ok(())
        })
        .unwrap();
        db.mark_batch("ledger-settle-full-0001", "synced", None)
            .unwrap();
        db.read(|conn| {
            let status: String = conn
                .query_row(
                    "SELECT sync_status FROM customer_ledger WHERE entry_uuid = 'settle-full-0001'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(status, "synced");
            Ok(())
        })
        .unwrap();
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn partial_balance_clearing_leaves_the_remainder_and_is_idempotent() {
        let (db, path) = settlement_db("partial-clear");
        seed_customer(&db, "cust-1", 6720);
        seed_invoice(
            &db,
            "inv-old",
            "INV-OLD",
            "cust-1",
            4000,
            "2026-11-01T08:00:00Z",
        );
        seed_invoice(
            &db,
            "inv-new",
            "INV-NEW",
            "cust-1",
            2720,
            "2026-11-02T08:00:00Z",
        );
        let posted = settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-part-0001", 2000, &[]),
        )
        .unwrap();
        assert_eq!(posted.allocations.len(), 1);
        assert_eq!(posted.allocations[0].invoice_uuid, "inv-old");
        assert_eq!(posted.allocations[0].payment_status, "PARTIAL");
        assert_eq!(posted.allocations[0].remaining_cents, 2000);
        assert_eq!(posted.outstanding_cents, 4720);
        assert_eq!(posted.unapplied_cents, 0);
        let selected = settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-part-0002", 2720, &["inv-new"]),
        )
        .unwrap();
        assert_eq!(selected.allocations.len(), 1);
        assert_eq!(selected.allocations[0].invoice_uuid, "inv-new");
        assert_eq!(selected.allocations[0].payment_status, "PAID");
        assert_eq!(selected.outstanding_cents, 2000);
        let replay = settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-part-0002", 2720, &["inv-new"]),
        )
        .unwrap();
        assert!(replay.duplicate);
        assert_eq!(replay.outstanding_cents, 2000);
        db.read(|conn| {
            let (old_due, old_status, new_due, rows, outbox): (i64, String, i64, i64, i64) = conn
                .query_row(
                    "SELECT
                        (SELECT due_cents FROM sales WHERE invoice_uuid = 'inv-old'),
                        (SELECT payment_status FROM sales WHERE invoice_uuid = 'inv-old'),
                        (SELECT due_cents FROM sales WHERE invoice_uuid = 'inv-new'),
                        (SELECT COUNT(*) FROM customer_ledger WHERE customer_id = 'cust-1' AND entry_type = 'credit'),
                        (SELECT COUNT(*) FROM sync_outbox WHERE entity_type = 'customer_ledger' AND sync_status = 'pending')",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?)),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(old_due, 2000);
            assert_eq!(old_status, "PARTIAL");
            assert_eq!(new_due, 0);
            assert_eq!(rows, 2);
            assert_eq!(outbox, 2);
            Ok(())
        })
        .unwrap();
        assert!(settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-part-0003", 5000, &[])
        )
        .is_err());
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn settlement_without_local_invoices_still_posts_the_ledger_and_outbox() {
        let (db, path) = settlement_db("unapplied-clear");
        seed_customer(&db, "cust-1", 1500);
        let posted = settle(
            &db,
            "cashier-1",
            "branch-1",
            &settlement("settle-open-0001", 1500, &[]),
        )
        .unwrap();
        assert_eq!(posted.allocations.len(), 0);
        assert_eq!(posted.unapplied_cents, 1500);
        assert_eq!(posted.outstanding_cents, 0);
        db.read(|conn| {
            let outbox: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_outbox WHERE entity_uuid = 'settle-open-0001' AND sync_status = 'pending'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(outbox, 1);
            Ok(())
        })
        .unwrap();
        let _ = std::fs::remove_file(&path);
    }
}
