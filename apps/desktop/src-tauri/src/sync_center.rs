use rusqlite::params;
use serde::Serialize;

use crate::auth::Session;
use crate::db::Db;

/// What a manager sees in the register's Sync Center: each queued checkout, return, shift, or cash movement,
/// and why the server refused it. Rejected batches stay rejected until a manager retries or discards them.
#[derive(Serialize)]
pub struct BatchRow {
    pub batch_id: String,
    pub status: String,
    pub entity_types: Vec<String>,
    pub event_count: i64,
    pub attempts: i64,
    pub last_error: Option<String>,
    pub created_at: String,
    pub last_attempt_at: Option<String>,
    /// Invoice / credit-note number, or a total, so the cashier can recognise the transaction.
    pub summary: String,
}

const RESOLVE_PERMISSION: &str = "pos:shift_manage";

pub fn list(db: &Db, status: Option<&str>, limit: i64) -> Result<Vec<BatchRow>, String> {
    db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT batch_id, MAX(status), GROUP_CONCAT(DISTINCT entity_type), COUNT(*), MAX(attempts),
                        MAX(last_error), MIN(created_at),
                        MAX(COALESCE(json_extract(payload, '$.invoice_number'), json_extract(payload, '$.credit_note_number'),
                                     json_extract(payload, '$.z_number'))),
                        MAX(json_extract(payload, '$.total_cents')), MAX(json_extract(payload, '$.total_refund_cents')),
                        MAX(json_extract(payload, '$.amount_cents')), MAX(last_attempt_at)
                 FROM sync_queue
                 WHERE (?1 IS NULL
                        OR (?1 IN ('attention', 'rejected') AND status IN ('needs_attention', 'rejected', 'failed', 'conflict'))
                        OR status = ?1)
                 GROUP BY batch_id ORDER BY MIN(rowid) DESC LIMIT ?2",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(params![status, limit], |row| {
                let types: String = row.get::<_, Option<String>>(2)?.unwrap_or_default();
                let number: Option<String> = row.get(7)?;
                let total: Option<i64> = row.get(8)?;
                let refund: Option<i64> = row.get(9)?;
                let moved: Option<i64> = row.get(10)?;
                let amount = total.or(refund).or(moved);
                let summary = match (number, amount) {
                    (Some(number), Some(cents)) => format!("{number} · {:.2}", cents as f64 / 100.0),
                    (Some(number), None) => number,
                    (None, Some(cents)) => format!("{:.2}", cents as f64 / 100.0),
                    (None, None) => String::new(),
                };
                Ok(BatchRow {
                    batch_id: row.get(0)?,
                    status: row.get(1)?,
                    entity_types: types.split(',').filter(|item| !item.is_empty()).map(str::to_string).collect(),
                    event_count: row.get(3)?,
                    attempts: row.get(4)?,
                    last_error: row.get(5)?,
                    created_at: row.get(6)?,
                    last_attempt_at: row.get(11)?,
                    summary,
                })
            })
            .map_err(|err| err.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|err| err.to_string());
        rows
    })
}

/// Retry puts a rejected batch back in the queue (after the cause was fixed on the server); discard drops it
/// for good and is reserved for managers, since a discarded sale never reaches the books.
pub fn resolve(db: &Db, session: &Session, batch_id: &str, action: &str) -> Result<(), String> {
    let to = match action {
        "retry" => "pending",
        "discard" => "discarded",
        _ => return Err("Unknown action.".into()),
    };
    if action == "discard"
        && !session
            .user
            .permissions
            .iter()
            .any(|item| item == RESOLVE_PERMISSION)
    {
        return Err("Only a manager can discard a rejected transaction.".into());
    }
    if action == "retry" {
        // Rebuild the payload from the local sale and ledger before the batch is pending again.
        db.prepare_outbound_batch(batch_id)?;
        crate::orders_local::refresh_queued(db, batch_id)?;
    }
    db.transaction(|tx| {
        let changed = tx
            .execute(
                "UPDATE sync_queue SET status = ?1, attempts = 0,
                    last_error = CASE
                        WHEN ?1 = 'discarded' THEN 'Discarded by ' || ?3
                        WHEN ?1 = 'pending' THEN NULL
                        ELSE last_error
                    END
                 WHERE batch_id = ?2 AND status IN ('needs_attention', 'rejected', 'failed', 'conflict')",
                params![to, batch_id, session.user.full_name],
            )
            .map_err(|err| err.to_string())?;
        if changed == 0 {
            return Err("Only transactions that need attention can be retried or discarded.".into());
        }
        Ok(())
    })
}

/// Puts stopped rows back in the waiting queue. Local sales, orders, and stock rows stay as they are.
pub fn requeue_stopped(db: &Db) -> Result<i64, String> {
    let batch_ids = db.read(|conn| {
        let mut statement = conn
            .prepare(
                "SELECT DISTINCT batch_id FROM sync_queue
                 WHERE status IN ('needs_attention', 'rejected', 'failed')
                    OR (status = 'pending' AND attempts >= ?1)",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(params![crate::sync_retry::ATTENTION_AFTER], |row| row.get(0))
            .map_err(|err| err.to_string())?;
        rows.collect::<Result<Vec<String>, _>>()
            .map_err(|err| err.to_string())
    })?;
    for batch_id in &batch_ids {
        db.prepare_outbound_batch(batch_id)?;
        crate::orders_local::refresh_queued(db, batch_id)?;
    }
    db.transaction(|tx| {
        let changed = tx
            .execute(
                "UPDATE sync_queue SET status = 'pending', attempts = 0, last_error = NULL
                 WHERE status IN ('needs_attention', 'rejected', 'failed')
                    OR (status = 'pending' AND attempts >= ?1)",
                params![crate::sync_retry::ATTENTION_AFTER],
            )
            .map_err(|err| err.to_string())?;
        Ok(changed as i64)
    })
}

pub fn conflict_count(db: &Db) -> Result<i64, String> {
    db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(DISTINCT batch_id) FROM sync_queue WHERE status = 'conflict'",
            [],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::{CashierProfile, Session};
    use crate::db::{Db, QueuedEvent};

    fn session() -> Session {
        Session {
            user: CashierProfile {
                id: "cashier-1".into(),
                username: "cashier".into(),
                full_name: "Cashier".into(),
                store_id: None,
                role_name: "Cashier".into(),
                permissions: vec![],
                max_discount_bps: None,
                addon_modules: vec![],
                addon_synced_at: 0,
                avatar_url: None,
            },
            mode: "offline",
            unlocked_at: 0,
        }
    }

    #[test]
    fn retry_rewrites_a_stuck_credit_sale_to_on_account() {
        let path = std::env::temp_dir().join(format!(
            "axiz-retry-credit-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        let payload = serde_json::json!({
            "id": "inv-stuck",
            "store_id": "branch-1",
            "cashier_id": "cashier-1",
            "customer_id": "cust-1",
            "currency": "AED",
            "payment_method": "credit",
            "subtotal_cents": 900,
            "tax_cents": 45,
            "total_cents": 945,
            "invoice_number": "BADR-AL-MADINAH-R01-000047",
            "items": [{
                "id": "line-1",
                "product_id": "prod-1",
                "quantity": 1,
                "unit_price_cents": 900,
                "tax_cents": 45,
                "line_total_cents": 945
            }],
            "tenders": [{"method": "credit", "amount_cents": 945, "reference": ""}]
        });
        db.enqueue(
            "batch-stuck",
            &[QueuedEvent {
                id: "evt-stuck".into(),
                idempotency_key: "sale-stuck".into(),
                entity_type: "sale".into(),
                operation: "upsert".into(),
                occurred_at: "2026-11-29T16:00:00Z".into(),
                payload: payload.clone(),
            }],
        )
        .unwrap();
        // An older till stored the register word. Sync Center retry must rebuild it from the local sale.
        db.transaction(|tx| {
            let encoded = serde_json::to_string(&payload).unwrap();
            tx.execute(
                "UPDATE sync_queue SET payload = ?1 WHERE batch_id = 'batch-stuck'",
                rusqlite::params![encoded],
            )
            .map_err(|err| err.to_string())?;
            tx.execute(
                "UPDATE sync_outbox SET payload_json = ?1 WHERE entity_type = 'sale'",
                rusqlite::params![encoded],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        db.mark_batch(
            "batch-stuck",
            "rejected",
            Some("Input should be 'cash' or 'on_account'"),
        )
        .unwrap();
        resolve(&db, &session(), "batch-stuck", "retry").unwrap();
        db.read(|conn| {
            let (status, body): (String, String) = conn
                .query_row(
                    "SELECT status, payload FROM sync_queue WHERE batch_id = 'batch-stuck'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(status, "pending");
            assert!(body.contains("\"on_account\""));
            assert!(!body.contains("\"credit\""));
            let local: String = conn
                .query_row(
                    "SELECT payment_method FROM sales WHERE invoice_uuid = 'inv-stuck'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(local, "credit");
            let ledger: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM customer_ledger WHERE entry_uuid = 'inv-stuck:credit'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(ledger, 1);
            Ok(())
        })
        .unwrap();
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn retry_fills_the_priced_option_from_the_local_menu() {
        let path = std::env::temp_dir().join(format!(
            "axiz-retry-option-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        let product = "11111111-1111-4111-8111-111111111111";
        let half = "22222222-2222-4222-8222-222222222222";
        db.transaction(|tx| {
            tx.execute(
                "INSERT INTO products (id, store_id, sku, barcode, name, category, price_cents, currency, is_serialized, stock_quantity)
                 VALUES (?1, 'store', 'DAAL', 'DAAL-1', 'Daal channa', 'Food', 945, 'AED', 0, 10)",
                rusqlite::params![product],
            )
            .map_err(|err| err.to_string())?;
            let menu = serde_json::json!({
                "price_options": {
                    product: [
                        {"id": half, "name": "Half", "price_cents": 500, "is_active": true, "position": 0},
                        {"id": "33333333-3333-4333-8333-333333333333", "name": "Full", "price_cents": 900, "is_active": true, "position": 1}
                    ]
                }
            });
            tx.execute(
                "INSERT INTO menu_cache (id, body, fetched_at) VALUES (1, ?1, 0)",
                rusqlite::params![menu.to_string()],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        let line = "44444444-4444-4444-8444-444444444444";
        let payload = serde_json::json!({
            "id": "55555555-5555-4555-8555-555555555555",
            "store_id": "store",
            "cashier_id": "cashier-1",
            "currency": "AED",
            "payment_method": "cash",
            "subtotal_cents": 945,
            "tax_cents": 0,
            "total_cents": 945,
            "invoice_number": "BADR-AL-MADINAH-R01-000049",
            "items": [{
                "id": line,
                "product_id": product,
                "quantity": 1,
                "unit_price_cents": 945,
                "list_price_cents": 945,
                "tax_cents": 0,
                "line_total_cents": 945
            }],
            "tenders": [{"method": "cash", "amount_cents": 945, "reference": ""}]
        });
        db.enqueue(
            "batch-daal",
            &[QueuedEvent {
                id: "evt-daal".into(),
                idempotency_key: "sale-daal".into(),
                entity_type: "sale".into(),
                operation: "upsert".into(),
                occurred_at: "2026-11-29T16:10:00Z".into(),
                payload,
            }],
        )
        .unwrap();
        db.read(|conn| {
            let pending: i64 = conn
                .query_row("SELECT COUNT(*) FROM sales WHERE invoice_number = 'BADR-AL-MADINAH-R01-000049'", [], |row| row.get(0))
                .map_err(|err| err.to_string())?;
            assert_eq!(pending, 1);
            Ok(())
        })
        .unwrap();
        db.transaction(|tx| {
            let stuck = serde_json::json!({
                "id": "55555555-5555-4555-8555-555555555555",
                "invoice_number": "BADR-AL-MADINAH-R01-000049",
                "total_cents": 945,
                "payment_method": "cash",
                "items": [{
                    "id": line,
                    "product_id": product,
                    "quantity": 1,
                    "unit_price_cents": 945,
                    "list_price_cents": 945,
                    "tax_cents": 0,
                    "line_total_cents": 945
                }]
            });
            tx.execute(
                "UPDATE sync_queue SET payload = ?1 WHERE batch_id = 'batch-daal'",
                rusqlite::params![stuck.to_string()],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        db.mark_batch(
            "batch-daal",
            "rejected",
            Some("Daal channa needs a priced option."),
        )
        .unwrap();
        resolve(&db, &session(), "batch-daal", "retry").unwrap();
        db.read(|conn| {
            let (status, body): (String, String) = conn
                .query_row(
                    "SELECT status, payload FROM sync_queue WHERE batch_id = 'batch-daal'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(status, "pending");
            assert!(body.contains(half));
            let saved: String = conn
                .query_row(
                    "SELECT price_option_id FROM sale_items WHERE item_uuid = ?1",
                    rusqlite::params![line],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(saved, half);
            Ok(())
        })
        .unwrap();
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn retry_sanitizes_an_open_order_idempotency_key() {
        let path = std::env::temp_dir().join(format!(
            "axiz-retry-key-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        let order = "11111111-1111-4111-8111-111111111111";
        let first = "22222222-2222-4222-8222-222222222222";
        let second = "33333333-3333-4333-8333-333333333333";
        let bad = format!("open_order-{order}-{first},{second}");
        db.enqueue(
            "batch-open",
            &[QueuedEvent {
                id: "evt-open".into(),
                idempotency_key: "open-order-placeholder".into(),
                entity_type: "open_order".into(),
                operation: "upsert".into(),
                occurred_at: "2026-11-29T16:20:00Z".into(),
                payload: serde_json::json!({
                    "id": order,
                    "store_id": "44444444-4444-4444-8444-444444444444",
                    "service_type": "DINE_IN",
                    "items": [{ "id": first }, { "id": second }]
                }),
            }],
        )
        .unwrap();
        db.transaction(|tx| {
            tx.execute(
                "UPDATE sync_queue SET idempotency_key = ?1 WHERE batch_id = 'batch-open'",
                rusqlite::params![bad],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
        .unwrap();
        db.mark_batch(
            "batch-open",
            "rejected",
            Some("Idempotency key should match pattern ^[A-Za-z0-9._:-]+$"),
        )
        .unwrap();
        resolve(&db, &session(), "batch-open", "retry").unwrap();
        db.read(|conn| {
            let (status, key): (String, String) = conn
                .query_row(
                    "SELECT status, idempotency_key FROM sync_queue WHERE batch_id = 'batch-open'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(status, "pending");
            assert!(!key.contains(','));
            assert!(crate::db::sanitize_idempotency_key(&bad) == key);
            assert!(key.len() >= 8 && key.len() <= 128);
            assert!(key
                .chars()
                .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | ':' | '-')));
            let still: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE batch_id = 'batch-open'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            assert_eq!(still, 1);
            Ok(())
        })
        .unwrap();
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn a_rejected_stock_sale_stays_listed_with_the_server_reason() {
        let path = std::env::temp_dir().join(format!(
            "axiz-stock-reject-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.enqueue(
            "batch-stock",
            &[QueuedEvent {
                id: "evt-stock".into(),
                idempotency_key: "sale-stock".into(),
                entity_type: "sale".into(),
                operation: "upsert".into(),
                occurred_at: "2026-11-29T16:30:00Z".into(),
                payload: serde_json::json!({
                    "id": "inv-stock",
                    "invoice_number": "BADR-AL-MADINAH-R01-000050",
                    "total_cents": 1500,
                    "payment_method": "cash"
                }),
            }],
        )
        .unwrap();
        db.mark_batch("batch-stock", "rejected", Some("Insufficient stock."))
            .unwrap();
        let rows = list(&db, Some("rejected"), 20).unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].batch_id, "batch-stock");
        assert_eq!(rows[0].status, "rejected");
        assert_eq!(rows[0].last_error.as_deref(), Some("Insufficient stock."));
        assert_eq!(rejected_count(&db).unwrap(), 1);
        requeue_stopped(&db).unwrap();
        let queued: (String, i64) = db
            .read(|conn| {
                conn.query_row(
                    "SELECT status, COUNT(*) FROM sync_queue WHERE batch_id = 'batch-stock'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(queued, ("pending".into(), 1));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn a_permanent_refusal_is_listed_for_attention() {
        let path = std::env::temp_dir().join(format!(
            "axiz-needs-attention-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.enqueue(
            "batch-order",
            &[QueuedEvent {
                id: "evt-order".into(),
                idempotency_key: "open_order-1-1".into(),
                entity_type: "open_order".into(),
                operation: "upsert".into(),
                occurred_at: "2026-12-26T12:00:00Z".into(),
                payload: serde_json::json!({"id": "order-1"}),
            }],
        )
        .unwrap();
        db.mark_batch("batch-order", "needs_attention", Some("The server refused this order."))
            .unwrap();
        let rows = list(&db, Some("attention"), 20).unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].status, "needs_attention");
        resolve(&db, &session(), "batch-order", "retry").unwrap();
        let count: i64 = db
            .read(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sync_queue WHERE batch_id = 'batch-order'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(count, 1);
        let _ = std::fs::remove_file(&path);
    }
}

pub fn rejected_count(db: &Db) -> Result<i64, String> {
    db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(DISTINCT batch_id) FROM sync_queue
             WHERE status IN ('needs_attention', 'rejected', 'failed')",
            [],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())
    })
}
