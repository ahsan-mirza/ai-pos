use std::path::Path;
use std::sync::Mutex;

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::auth::CashierProfile;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProductRow {
    pub id: String,
    pub store_id: String,
    pub sku: String,
    pub barcode: String,
    pub name: String,
    #[serde(default)]
    pub model_number: Option<String>,
    #[serde(default)]
    pub brand: Option<String>,
    pub category: String,
    pub price_cents: i64,
    pub currency: String,
    pub is_serialized: bool,
    pub stock_quantity: i64,
    #[serde(default = "one")]
    pub min_order_quantity: i64,
    #[serde(default = "piece_only")]
    pub sellable_units: Vec<String>,
    /// product_prices rows (tier, price, MOQ, volume breaks) exactly as the API returns them.
    #[serde(default = "empty_list")]
    pub prices: serde_json::Value,
    #[serde(default = "standard_tax")]
    pub tax_category: String,
    /// The entered price already contains tax. Older catalogue rows are tax-exclusive.
    #[serde(default)]
    pub price_includes_tax: bool,
    #[serde(default)]
    pub is_open_price: bool,
    #[serde(default)]
    pub is_service: bool,
    /// Parent model (size x colour grid) and this variant's attributes, for the register's variant picker.
    #[serde(default)]
    pub product_model_id: Option<String>,
    #[serde(default)]
    pub model_name: Option<String>,
    #[serde(default = "empty_object")]
    pub variant_attributes: serde_json::Value,
    /// "api" once the row came from the server; registers only sync product rows the server lacks.
    #[serde(default = "seed_origin")]
    pub origin: String,
    /// Weighed goods: stock and sale quantities count grams and price_cents is per kilogram.
    #[serde(default)]
    pub sold_by_weight: bool,
    #[serde(default)]
    pub plu_code: Option<String>,
    #[serde(default)]
    pub tare_grams: i64,
    /// Soonest batch expiry at this branch (expiry-first stock module), as YYYY-MM-DD.
    #[serde(default)]
    pub nearest_expiry: Option<String>,
    /// The packs in sellable_units with names and factors (built-in and the business's own units of measure).
    #[serde(default = "empty_list")]
    pub unit_options: serde_json::Value,
    /// Recipes module: a dish drawn from its ingredients (no stock check), and ingredients the register never sells.
    #[serde(default)]
    pub has_recipe: bool,
    /// Restaurant and cafe dishes sold without drawing a recipe. Missing stays false.
    #[serde(default)]
    pub sell_without_recipe: bool,
    #[serde(default)]
    pub is_ingredient: bool,
    /// Business-wide and this branch's price-list entries, as the API returns them.
    #[serde(default = "empty_list")]
    pub price_lists: serde_json::Value,
    /// Cover photo; product cards fall back to the category icon when it is missing or offline.
    #[serde(default)]
    pub image_url: Option<String>,
    #[serde(default)]
    pub thumb_url: Option<String>,
    /// Fashion attributes, for search and the product card.
    #[serde(default)]
    pub season: Option<String>,
    #[serde(default)]
    pub collection: Option<String>,
    #[serde(default)]
    pub gender: Option<String>,
    /// Price before the active markdown; the card strikes it through.
    #[serde(default)]
    pub compare_at_cents: Option<i64>,
    /// Inactive products stay in the cache for returns, but the register does not offer them.
    #[serde(default = "active_product")]
    pub is_active: bool,
}

fn standard_tax() -> String {
    "STANDARD".to_string()
}

fn seed_origin() -> String {
    "seed".to_string()
}

fn one() -> i64 {
    1
}

fn active_product() -> bool {
    true
}

fn piece_only() -> Vec<String> {
    vec!["PIECE".to_string()]
}

fn empty_list() -> serde_json::Value {
    serde_json::Value::Array(Vec::new())
}

fn empty_object() -> serde_json::Value {
    serde_json::Value::Object(serde_json::Map::new())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchHit {
    pub product: ProductRow,
    #[serde(rename = "match")]
    pub match_kind: String,
    #[serde(default)]
    pub serial_kind: Option<String>,
    #[serde(default)]
    pub serial_status: Option<String>,
}

const MAX_SEARCH_TOKENS: usize = 6;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QueuedEvent {
    pub id: String,
    pub idempotency_key: String,
    pub entity_type: String,
    pub operation: String,
    pub payload: serde_json::Value,
    pub occurred_at: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct BatchStatus {
    pub status: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone)]
pub struct CachedUser {
    pub user_id: String,
    pub username: String,
    pub full_name: String,
    pub store_id: Option<String>,
    pub role_name: String,
    pub permissions: String,
    pub pin_hash: String,
    pub failed_attempts: i64,
    pub locked_until: Option<i64>,
    pub max_discount_bps: Option<i64>,
    pub addon_modules: String,
    pub updated_at: i64,
    pub provisioning_status: String,
    pub is_active: i64,
}

pub struct CashierDirectoryRow {
    pub user_id: String,
    pub display_name: String,
    pub initials: String,
    pub role_label: String,
    pub avatar_url: Option<String>,
}

pub struct SyncedStaff {
    pub user_id: String,
    pub username: String,
    pub full_name: String,
    pub store_id: Option<String>,
    pub role_name: String,
    pub permissions: String,
    pub pin_hash: String,
    pub is_active: bool,
    pub max_discount_bps: Option<i64>,
}

fn cached_user_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<CachedUser> {
    Ok(CachedUser {
        user_id: row.get(0)?,
        username: row.get(1)?,
        full_name: row.get(2)?,
        store_id: row.get(3)?,
        role_name: row.get(4)?,
        permissions: row.get(5)?,
        pin_hash: row.get(6)?,
        failed_attempts: row.get(7)?,
        locked_until: row.get(8)?,
        max_discount_bps: row.get(9)?,
        addon_modules: row.get(10)?,
        updated_at: row.get(11)?,
        provisioning_status: row.get(12)?,
        is_active: row.get(13)?,
    })
}

const CACHED_USER_COLUMNS: &str = "user_id, username, full_name, store_id, role_name, permissions, pin_hash, \
     failed_attempts, locked_until, max_discount_bps, addon_modules, updated_at, provisioning_status, is_active";

const PRODUCT_COLUMNS: &str = "id, store_id, sku, barcode, name, category, price_cents, currency, is_serialized, \
     stock_quantity, model_number, brand, min_order_quantity, sellable_units, prices_json, tax_category, \
     is_open_price, origin, is_service, product_model_id, model_name, variant_json, sold_by_weight, plu_code, \
     tare_grams, nearest_expiry, units_json, has_recipe, is_ingredient, price_lists_json, image_url, thumb_url, \
     season, collection, gender, compare_at_cents, is_active, price_includes_tax, sell_without_recipe";
const PRODUCT_COLUMN_COUNT: usize = 39;

/// Writes the frozen checkout currency and tax into the same transaction as the catalogue or a pull.
fn write_checkout_settings(tx: &Connection, text: &str) -> Result<(), String> {
    let value: serde_json::Value = serde_json::from_str(text).map_err(|err| err.to_string())?;
    let currency = value
        .get("currency")
        .and_then(|item| item.as_str())
        .unwrap_or("")
        .trim()
        .to_ascii_uppercase();
    if currency.len() != 3 || !currency.chars().all(|item| item.is_ascii_uppercase()) {
        return Err("The checkout settings have no currency.".into());
    }
    let tax = serde_json::json!({
        "enforced": value.get("vat_registered").and_then(|item| item.as_bool()).unwrap_or(false),
        "prices_include_vat": value.get("prices_include_vat").and_then(|item| item.as_bool()).unwrap_or(false),
        "standard_rate_bps": value.get("standard_rate_bps").and_then(|item| item.as_i64()).unwrap_or(500),
        "trn": value.get("trn").cloned().unwrap_or(serde_json::Value::Null),
        "legal_name": value.get("legal_name").cloned().unwrap_or(serde_json::Value::Null),
        "legal_name_ar": value.get("legal_name_ar").cloned().unwrap_or(serde_json::Value::Null),
        "tax_authority": value.get("tax_authority").and_then(|item| item.as_str()).unwrap_or("fta"),
    });
    let tax_json = tax.to_string();
    let receipt_json = match value.get("receipt") {
        Some(receipt) if !receipt.is_null() => Some(receipt.to_string()),
        _ => None,
    };
    tx.execute(
        "INSERT INTO business_settings (id, currency, fetched_at, tax_json, receipt_json)
         VALUES (1, ?1, strftime('%s','now'), ?2, ?3)
         ON CONFLICT(id) DO UPDATE SET
            currency = excluded.currency,
            fetched_at = excluded.fetched_at,
            tax_json = excluded.tax_json,
            receipt_json = COALESCE(excluded.receipt_json, business_settings.receipt_json)",
        params![currency, tax_json, receipt_json],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

pub struct Db {
    conn: Mutex<Connection>,
}

impl Db {
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|err| err.to_string())?;
        }
        let conn = Connection::open(path).map_err(|err| err.to_string())?;
        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .map_err(|err| err.to_string())?;
        migrate(&conn)?;
        let _ = conn.execute(
            "ALTER TABLE sync_queue ADD COLUMN origin_device_id TEXT NOT NULL DEFAULT ''",
            [],
        );
        crate::search_index::migrate(&conn)?;
        crate::returns::migrate(&conn)?;
        crate::settings::migrate(&conn)?;
        crate::customers::migrate(&conn)?;
        crate::serials::migrate(&conn)?;
        crate::audit::migrate(&conn)?;
        crate::documents::migrate(&conn)?;
        crate::printer::migrate(&conn)?;
        crate::local_expenses::migrate(&conn)?;
        crate::shifts::migrate(&conn)?;
        crate::held::migrate(&conn)?;
        crate::table_sessions::migrate(&conn)?;
        crate::local_bills::migrate(&conn)?;
        crate::margin::migrate(&conn)?;
        crate::timeclock::migrate(&conn)?;
        crate::menu::migrate(&conn)?;
        crate::api_cache::migrate(&conn)?;
        crate::orders_local::migrate(&conn)?;
        crate::floor_local::migrate(&conn)?;
        crate::stock_local::migrate(&conn)?;
        drop_bundled_demo(&conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    /// Every whitespace-separated token must appear (case-insensitive, partial) in name, model, barcode,
    /// SKU, category, or brand. Model, SKU, and barcode also match with separators removed. Words of three or
    /// more characters go through the trigram index (search_index); shorter ones are LIKE-filtered.
    pub fn search_products(&self, query: &str, limit: i64) -> Result<Vec<SearchHit>, String> {
        let lowered = query.trim().to_lowercase();
        let tokens: Vec<&str> = lowered.split_whitespace().take(MAX_SEARCH_TOKENS).collect();
        if tokens.is_empty() {
            return Ok(Vec::new());
        }
        let mut values: Vec<String> = vec![lowered.clone(), format!("{}%", like_escape(tokens[0]))];
        let mut clauses = Vec::new();
        let mut indexed = Vec::new();
        for token in &tokens {
            if token.chars().count() >= crate::search_index::MIN_CHARS {
                indexed.push(crate::search_index::term(token, &compact(token)));
                continue;
            }
            values.push(format!("%{}%", like_escape(token)));
            let plain = values.len();
            let compact = compact(token);
            let mut ors: Vec<String> = [
                "name",
                "IFNULL(model_number, '')",
                "barcode",
                "sku",
                "category",
                "IFNULL(brand, '')",
                "IFNULL(season, '')",
                "IFNULL(collection, '')",
            ]
            .iter()
            .map(|field| format!("{field} LIKE ?{plain} ESCAPE '\\'"))
            .collect();
            if !compact.is_empty() {
                values.push(format!("%{}%", like_escape(&compact)));
                let squeezed = values.len();
                for field in ["IFNULL(model_number, '')", "sku", "barcode"] {
                    ors.push(format!(
                        "REPLACE(REPLACE({field}, '-', ''), ' ', '') LIKE ?{squeezed} ESCAPE '\\'"
                    ));
                }
            }
            clauses.push(format!("({})", ors.join(" OR ")));
        }
        if !indexed.is_empty() {
            values.push(indexed.join(" AND "));
            clauses.push(format!(
                "rowid IN (SELECT rowid FROM products_fts WHERE products_fts MATCH ?{})",
                values.len()
            ));
        }
        values.push(limit.to_string());
        let limit_param = values.len();
        let sql = format!(
            "SELECT {PRODUCT_COLUMNS}, (LOWER(barcode) = ?1 OR LOWER(sku) = ?1) AS is_exact FROM products
             WHERE {}
             ORDER BY CASE WHEN LOWER(barcode) = ?1 OR LOWER(sku) = ?1 THEN 0
                           WHEN LOWER(name) LIKE ?2 ESCAPE '\\' THEN 1 ELSE 2 END, name
             LIMIT ?{limit_param}",
            clauses.join(" AND ")
        );
        let conn = self.lock()?;
        let mut statement = conn.prepare(&sql).map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(rusqlite::params_from_iter(values.iter()), |row| {
                Ok(SearchHit {
                    product: read_product(row)?,
                    match_kind: if row.get::<_, bool>(PRODUCT_COLUMN_COUNT)? {
                        "exact".into()
                    } else {
                        "text".into()
                    },
                    serial_kind: None,
                    serial_status: None,
                })
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
            .map_err(|err| err.to_string())
    }

    pub fn list_products(&self) -> Result<Vec<ProductRow>, String> {
        let conn = self.lock()?;
        let mut statement = conn
            .prepare(&format!(
                "SELECT {PRODUCT_COLUMNS} FROM products ORDER BY name"
            ))
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map([], read_product)
            .map_err(|err| err.to_string())?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
            .map_err(|err| err.to_string())
    }

    /// Replaces the local catalog with the server's rows so stock and prices mirror Postgres.
    pub fn replace_products(&self, products: &[ProductRow]) -> Result<(), String> {
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(|err| err.to_string())?;
        tx.execute("DELETE FROM products", [])
            .map_err(|err| err.to_string())?;
        for product in products {
            let mut row = product.clone();
            row.origin = "api".to_string();
            insert_product_available(&tx, &mut row)?;
        }
        tx.commit().map_err(|err| err.to_string())
    }

    pub fn enqueue(&self, batch_id: &str, events: &[QueuedEvent]) -> Result<(), String> {
        self.transaction(|tx| insert_events(tx, batch_id, events))
    }

    /// Stores a verified allocation manifest. The caller has already checked the signature.
    pub fn save_allocation(
        &self,
        allocation_id: &str,
        product_id: &str,
        quantity: i64,
        payload: &str,
        signature: &str,
        key_id: &str,
    ) -> Result<(), String> {
        self.transaction(|tx| {
            tx.execute(
                "INSERT OR IGNORE INTO terminal_allocations (
                    allocation_id, product_id, quantity_allocated, quantity_consumed,
                    last_sequence, status, payload, signature, key_id
                 ) VALUES (?1, ?2, ?3, 0, 0, 'ACTIVE', ?4, ?5, ?6)",
                params![
                    allocation_id,
                    product_id,
                    quantity,
                    payload,
                    signature,
                    key_id
                ],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
    }

    /// Decrements one allocation and writes the queue row in the same SQLite transaction.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn consume_allocation(
        &self,
        allocation_id: &str,
        quantity: i64,
        batch_id: &str,
        events: &[QueuedEvent],
    ) -> Result<i64, String> {
        if quantity < 1 {
            return Err("Allocation quantity must be a positive integer.".into());
        }
        self.transaction(|tx| {
            let changed = tx
                .execute(
                    "UPDATE terminal_allocations
                     SET quantity_consumed = quantity_consumed + ?1,
                         last_sequence = last_sequence + 1,
                         status = CASE
                             WHEN quantity_consumed + ?1 = quantity_allocated THEN 'EXHAUSTED'
                             ELSE status
                         END
                     WHERE allocation_id = ?2 AND status = 'ACTIVE'
                       AND quantity_allocated - quantity_consumed >= ?1",
                    params![quantity, allocation_id],
                )
                .map_err(|err| err.to_string())?;
            if changed != 1 {
                return Err("Available offline allocation is not enough for this sale.".into());
            }
            let sequence: i64 = tx
                .query_row(
                    "SELECT last_sequence FROM terminal_allocations WHERE allocation_id = ?1",
                    params![allocation_id],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())?;
            insert_events(tx, batch_id, events)?;
            Ok(sequence)
        })
    }

    /// Consumes every draw and writes the queue, including the sale payload, in one transaction.
    /// A shortfall or a duplicate idempotency key leaves the allocation and the queue unchanged.
    pub fn enqueue_consuming(
        &self,
        batch_id: &str,
        events: &[QueuedEvent],
        draws: &[(String, String, i64)],
    ) -> Result<(), String> {
        if draws.is_empty() {
            return self.enqueue(batch_id, events);
        }
        self.transaction(|tx| {
            let mut stamped = events.to_vec();
            let mut allocations = Vec::new();
            for (allocation_id, product_id, quantity) in draws {
                if *quantity < 1 {
                    return Err("Allocation quantity must be a positive integer.".into());
                }
                let changed = tx
                    .execute(
                        "UPDATE terminal_allocations
                         SET quantity_consumed = quantity_consumed + ?1,
                             last_sequence = last_sequence + 1,
                             status = CASE
                                 WHEN quantity_consumed + ?1 = quantity_allocated THEN 'EXHAUSTED'
                                 ELSE status
                             END
                         WHERE allocation_id = ?2 AND status = 'ACTIVE'
                           AND quantity_allocated - quantity_consumed >= ?1",
                        params![quantity, allocation_id],
                    )
                    .map_err(|err| err.to_string())?;
                if changed != 1 {
                    return Err("Available offline allocation is not enough for this sale.".into());
                }
                let sequence: i64 = tx
                    .query_row(
                        "SELECT last_sequence FROM terminal_allocations WHERE allocation_id = ?1",
                        params![allocation_id],
                        |row| row.get(0),
                    )
                    .map_err(|err| err.to_string())?;
                allocations.push(serde_json::json!({
                    "allocation_id": allocation_id,
                    "product_id": product_id,
                    "quantity": quantity,
                    "sequence": sequence,
                }));
            }
            for event in &mut stamped {
                if event.entity_type == "sale" {
                    event.payload["allocations"] = serde_json::Value::Array(allocations.clone());
                }
            }
            insert_events(tx, batch_id, &stamped)
        })
    }

    #[cfg_attr(not(test), allow(dead_code))]
    pub fn allocation_remaining(&self, allocation_id: &str) -> Result<Option<i64>, String> {
        self.read(|conn| {
            conn.query_row(
                "SELECT quantity_allocated - quantity_consumed FROM terminal_allocations WHERE allocation_id = ?1",
                params![allocation_id],
                |row| row.get(0),
            )
            .map(Some)
            .or_else(|err| match err {
                rusqlite::Error::QueryReturnedNoRows => Ok(None),
                other => Err(other.to_string()),
            })
        })
    }

    /// Runs `work` in one SQLite transaction so feature modules can write alongside the sync queue atomically.
    pub fn transaction<T>(
        &self,
        work: impl FnOnce(&rusqlite::Transaction<'_>) -> Result<T, String>,
    ) -> Result<T, String> {
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(|err| err.to_string())?;
        let value = work(&tx)?;
        tx.commit().map_err(|err| err.to_string())?;
        Ok(value)
    }

    pub fn read<T>(
        &self,
        work: impl FnOnce(&Connection) -> Result<T, String>,
    ) -> Result<T, String> {
        let conn = self.lock()?;
        work(&conn)
    }

    /// Oldest pending batch. A batch is one checkout and is pushed as one server transaction.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn next_pending_batch(&self) -> Result<Option<(String, Vec<QueuedEvent>)>, String> {
        self.next_pending_except(&[])
    }

    /// Oldest pending batch that is not in `skip`. A batch that just failed stays pending, but this flush
    /// moves on so a later sale or cash movement is not stuck behind it.
    pub fn next_pending_except(
        &self,
        skip: &[String],
    ) -> Result<Option<(String, Vec<QueuedEvent>)>, String> {
        self.next_pending_except_force(skip, false)
    }

    /// Same selection as [`Self::next_pending_except`]. `force` ignores the backoff delay.
    pub fn next_pending_except_force(
        &self,
        skip: &[String],
        force: bool,
    ) -> Result<Option<(String, Vec<QueuedEvent>)>, String> {
        self.promote_exhausted()?;
        let conn = self.lock()?;
        let mut statement = conn
            .prepare(
                "SELECT batch_id, MAX(attempts), MAX(last_attempt_at)
                 FROM sync_queue
                 WHERE status = 'pending'
                   AND entity_type NOT IN ('dining_table', 'dining_area', 'stock_adjustment')
                 GROUP BY batch_id
                 ORDER BY MIN(rowid)",
            )
            .map_err(|err| err.to_string())?;
        let candidates = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, Option<String>>(2)?,
                ))
            })
            .map_err(|err| err.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|err| err.to_string())?;
        drop(statement);
        let now = crate::sync_retry::now_secs();
        let Some(batch_id) = candidates.into_iter().find_map(|(batch_id, attempts, last_attempt_at)| {
            if skip.iter().any(|id| id == &batch_id) {
                return None;
            }
            crate::sync_retry::due(
                attempts,
                last_attempt_at.as_deref(),
                &batch_id,
                now,
                force,
            )
            .then_some(batch_id)
        }) else {
            return Ok(None);
        };
        let mut statement = conn
            .prepare(
                "SELECT id, idempotency_key, entity_type, operation, payload, occurred_at
                 FROM sync_queue WHERE batch_id = ?1 AND status = 'pending' ORDER BY rowid",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(params![batch_id], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, String>(5)?,
                ))
            })
            .map_err(|err| err.to_string())?;
        let mut events = Vec::new();
        for row in rows {
            let (id, idempotency_key, entity_type, operation, payload, occurred_at) =
                row.map_err(|err| err.to_string())?;
            events.push(QueuedEvent {
                id,
                idempotency_key,
                entity_type,
                operation,
                payload: serde_json::from_str(&payload).map_err(|err| err.to_string())?,
                occurred_at,
            });
        }
        Ok(Some((batch_id, events)))
    }

    pub fn readiness_counts(&self) -> Result<(i64, i64), String> {
        let conn = self.lock()?;
        let products: i64 = conn
            .query_row("SELECT COUNT(*) FROM products", [], |row| row.get(0))
            .map_err(|err| err.to_string())?;
        let staff: i64 = conn
            .query_row("SELECT COUNT(*) FROM cached_users", [], |row| row.get(0))
            .map_err(|err| err.to_string())?;
        Ok((products, staff))
    }

    pub fn config_count(&self, dataset: &str) -> Result<i64, String> {
        let table = match dataset {
            "menu" => "register_menu",
            "floor" => "register_floor",
            _ => return Err("unknown config dataset".to_string()),
        };
        self.read(|conn| {
            conn.query_row(
                &format!("SELECT COUNT(*) FROM {table} WHERE operation != 'delete'"),
                [],
                |row| row.get(0),
            )
            .map_err(|err| err.to_string())
        })
    }

    /// Active signed menu or floor payloads. The checkout screen reads these when the API is down.
    pub fn config_payloads(&self, dataset: &str) -> Result<Vec<String>, String> {
        let table = match dataset {
            "menu" => "register_menu",
            "floor" => "register_floor",
            _ => return Err("unknown config dataset".to_string()),
        };
        self.read(|conn| {
            let mut stmt = conn
                .prepare(&format!(
                    "SELECT payload FROM {table} WHERE operation != 'delete' AND payload IS NOT NULL"
                ))
                .map_err(|err| err.to_string())?;
            let rows = stmt
                .query_map([], |row| row.get(0))
                .map_err(|err| err.to_string())?
                .collect::<Result<Vec<String>, _>>()
                .map_err(|err| err.to_string())?;
            Ok(rows)
        })
    }

    /// `incomplete` until a generation is activated. A product count by itself is not complete.
    pub fn bootstrap_label(&self) -> String {
        self.read(|conn| {
            let status: Result<String, _> = conn.query_row(
                "SELECT status FROM bootstrap_state WHERE id = 1",
                [],
                |row| row.get(0),
            );
            Ok(match status {
                Ok(value) if value == "complete" => "complete".to_string(),
                Ok(value) if value == "in_progress" => "in_progress".to_string(),
                Ok(value) if value == "failed" => "failed".to_string(),
                Ok(value) if value == "pull_failed" => "pull_failed".to_string(),
                Ok(value) if value == "incomplete" => "incomplete".to_string(),
                Err(_) => String::new(),
                _ => String::new(),
            })
        })
        .unwrap_or_else(|_| "failed".to_string())
    }

    pub fn stage_products(&self, generation: i64, rows: &[(String, String)]) -> Result<(), String> {
        self.transaction(|tx| {
            tx.execute(
                "INSERT INTO bootstrap_state (id, schema_version, generation, status, last_seq)
                 VALUES (1, 1, ?1, 'in_progress', 0)
                 ON CONFLICT(id) DO UPDATE SET status = 'in_progress'",
                params![generation],
            )
            .map_err(|err| err.to_string())?;
            for (id, payload) in rows {
                let existing: Result<String, _> = tx.query_row(
                    "SELECT payload FROM bootstrap_stage WHERE generation = ?1 AND id = ?2",
                    params![generation, id],
                    |row| row.get(0),
                );
                if let Ok(previous) = existing {
                    if previous != *payload {
                        return Err("duplicate page does not match the staged row".to_string());
                    }
                    continue;
                }
                tx.execute(
                    "INSERT INTO bootstrap_stage (generation, id, payload) VALUES (?1, ?2, ?3)",
                    params![generation, id, payload],
                )
                .map_err(|err| err.to_string())?;
            }
            Ok(())
        })
    }

    /// Replaces the product cache only when the staged generation has the expected row count.
    /// `sync_queue` is not in this statement.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn activate_bootstrap(
        &self,
        generation: i64,
        expected: i64,
        cursor: &str,
        settings: Option<&str>,
    ) -> Result<(), String> {
        self.finish_bootstrap(generation, expected, cursor, settings, &[], &[])
    }

    /// Replaces products, menu, and floor together. A short download never reaches this call.
    pub fn finish_bootstrap(
        &self,
        generation: i64,
        expected: i64,
        cursor: &str,
        settings: Option<&str>,
        menu: &[(String, String)],
        floor: &[(String, String)],
    ) -> Result<(), String> {
        let count: i64 = self.read(|conn| {
            conn.query_row(
                "SELECT COUNT(*) FROM bootstrap_stage WHERE generation = ?1",
                params![generation],
                |row| row.get(0),
            )
            .map_err(|err| err.to_string())
        })?;
        if count != expected {
            self.transaction(|tx| {
                let stored: i64 = tx
                    .query_row("SELECT generation FROM bootstrap_state WHERE id = 1", [], |row| row.get(0))
                    .unwrap_or(generation);
                let status = if stored != generation { "complete" } else { "failed" };
                tx.execute(
                    "UPDATE bootstrap_state SET status = ?1, last_error = 'incomplete' WHERE id = 1",
                    params![status],
                )
                .map_err(|err| err.to_string())?;
                Ok(())
            })?;
            return Err("incomplete bootstrap".to_string());
        }
        self.transaction(|tx| {
            let mut stmt = tx
                .prepare("SELECT payload FROM bootstrap_stage WHERE generation = ?1 ORDER BY id")
                .map_err(|err| err.to_string())?;
            let parsed: Vec<ProductRow> = stmt
                .query_map(params![generation], |row| row.get::<_, String>(0))
                .map_err(|err| err.to_string())?
                .map(|payload| {
                    let text = payload.map_err(|err| err.to_string())?;
                    serde_json::from_str(&text).map_err(|err| err.to_string())
                })
                .collect::<Result<Vec<_>, _>>()?;
            drop(stmt);
            tx.execute("DELETE FROM products", [])
                .map_err(|err| err.to_string())?;
            for product in &parsed {
                insert_product(tx, product)?;
            }
            if let Some(text) = settings {
                write_checkout_settings(tx, text)?;
            }
            replace_config(tx, "register_menu", menu)?;
            replace_config(tx, "register_floor", floor)?;
            tx.execute(
                "UPDATE bootstrap_state SET status = 'complete', generation = ?1, cursor = ?2, last_error = NULL WHERE id = 1",
                params![generation, cursor],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
    }

    /// Applies one pull batch and the new sequence in the same transaction.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn apply_product_pull(
        &self,
        changes: &[(i64, String, String, Option<String>)],
        cursor: &str,
    ) -> Result<(), String> {
        let expanded: Vec<_> = changes
            .iter()
            .map(|(seq, operation, id, payload)| {
                (
                    *seq,
                    "products".to_string(),
                    operation.clone(),
                    id.clone(),
                    payload.clone(),
                )
            })
            .collect();
        self.apply_catalogue_pull("", &expanded, cursor)
    }

    /// One pull page. `store_id` drops a floor row that names another branch. Menu is tenant-wide.
    pub fn apply_catalogue_pull(
        &self,
        store_id: &str,
        changes: &[(i64, String, String, String, Option<String>)],
        cursor: &str,
    ) -> Result<(), String> {
        self.transaction(|tx| {
            let last: i64 = tx
                .query_row("SELECT last_seq FROM bootstrap_state WHERE id = 1", [], |row| row.get(0))
                .unwrap_or(0);
            let mut expected = last;
            for (seq, _, _, _, _) in changes {
                if *seq <= last {
                    continue;
                }
                if *seq != expected + 1 {
                    return Err("pull batch skipped a change".to_string());
                }
                expected = *seq;
            }
            let mut next = last;
            for (seq, dataset, operation, id, payload) in changes {
                if *seq <= last {
                    continue;
                }
                if operation == "omit" {
                    next = *seq;
                    continue;
                }
                if dataset == "menu" || dataset == "floor" {
                    if dataset == "floor" && floor_is_other_branch(store_id, payload.as_deref()) {
                        next = *seq;
                        continue;
                    }
                    // A seated table with an unpushed ticket keeps its local row until that event lands.
                    if dataset == "floor" && floor_has_pending_ticket(tx, id)? {
                        next = *seq;
                        continue;
                    }
                    if dataset == "floor" && crate::floor_local::pending_edit(tx, id)? {
                        next = *seq;
                        continue;
                    }
                    let table = if dataset == "menu" { "register_menu" } else { "register_floor" };
                    upsert_config(tx, table, id, operation, payload.as_deref(), *seq)?;
                    next = *seq;
                    continue;
                }
                if operation == "settings" {
                    let text = payload.clone().ok_or_else(|| "missing checkout settings".to_string())?;
                    write_checkout_settings(tx, &text)?;
                } else if operation == "delete" {
                    tx.execute("UPDATE products SET is_active = 0 WHERE id = ?1", params![id])
                        .map_err(|err| err.to_string())?;
                } else {
                    let text = payload.clone().ok_or_else(|| "missing product payload".to_string())?;
                    let mut value: serde_json::Value = serde_json::from_str(&text).map_err(|err| err.to_string())?;
                    let authoritative = value
                        .get("stock_authoritative")
                        .and_then(|item| item.as_bool())
                        .unwrap_or(true);
                    if !authoritative && merge_product_identity(tx, id, &value)? {
                        // A later edit names the product. The photo, stock, and other columns stay.
                        next = *seq;
                        continue;
                    }
                    if !authoritative {
                        if let Ok(previous) = tx.query_row(
                            "SELECT stock_quantity FROM products WHERE id = ?1",
                            params![id],
                            |row| row.get::<_, i64>(0),
                        ) {
                            if let Some(object) = value.as_object_mut() {
                                object.insert("stock_quantity".into(), serde_json::Value::from(previous));
                            }
                        }
                    }
                    if let Some(object) = value.as_object_mut() {
                        let missing_store = object
                            .get("store_id")
                            .and_then(|item| item.as_str())
                            .map(str::is_empty)
                            .unwrap_or(true);
                        if missing_store && !store_id.is_empty() {
                            object.insert("store_id".to_string(), serde_json::Value::String(store_id.to_string()));
                        }
                    }
                    let mut product: ProductRow = match serde_json::from_value(value) {
                        Ok(product) => product,
                        // A partial feed row for a product this register has not stored yet. The next
                        // full catalogue refresh writes it. Failing the page would stall every later change.
                        Err(_) if !authoritative => {
                            next = *seq;
                            continue;
                        }
                        Err(err) => return Err(err.to_string()),
                    };
                    if product.id != *id {
                        return Err("record id does not match the payload".to_string());
                    }
                    tx.execute("DELETE FROM products WHERE id = ?1", params![id])
                        .map_err(|err| err.to_string())?;
                    insert_product(tx, &mut product)?;
                }
                next = *seq;
            }
            tx.execute(
                "UPDATE bootstrap_state SET last_seq = ?1, cursor = ?2, status = 'complete' WHERE id = 1",
                params![next, cursor],
            )
                .map_err(|err| err.to_string())?;
            Ok(())
        })
    }

    #[cfg_attr(not(test), allow(dead_code))]
    pub fn bootstrap_last_seq(&self) -> Result<i64, String> {
        self.read(|conn| {
            conn.query_row(
                "SELECT last_seq FROM bootstrap_state WHERE id = 1",
                [],
                |row| row.get(0),
            )
            .map_err(|err| err.to_string())
        })
    }

    #[cfg_attr(not(test), allow(dead_code))]
    pub fn register_config(
        &self,
        dataset: &str,
        record_id: &str,
    ) -> Result<Option<String>, String> {
        let table = match dataset {
            "menu" => "register_menu",
            "floor" => "register_floor",
            _ => return Err("unknown config dataset".to_string()),
        };
        self.read(|conn| {
            conn.query_row(
                &format!(
                    "SELECT payload FROM {table} WHERE record_id = ?1 AND operation != 'delete'"
                ),
                params![record_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| err.to_string())
        })
    }

    /// Drops a cursor the server will no longer honor so the next flush downloads a fresh snapshot.
    pub fn forget_bootstrap_cursor(&self) -> Result<(), String> {
        self.transaction(|tx| {
            tx.execute(
                "UPDATE bootstrap_state SET cursor = '', status = 'reset', last_error = NULL WHERE id = 1",
                [],
            )
            .map_err(|err| err.to_string())?;
            Ok(())
        })
    }

    pub fn bootstrap_cursor(&self) -> Result<Option<String>, String> {
        self.read(|conn| {
            let value: Result<Option<String>, _> = conn.query_row(
                "SELECT cursor FROM bootstrap_state WHERE id = 1 AND status = 'complete'",
                [],
                |row| row.get(0),
            );
            Ok(value.unwrap_or(None).filter(|cursor| !cursor.is_empty()))
        })
    }

    pub fn pending_breakdown(&self) -> Result<(i64, i64, i64), String> {
        let conn = self.lock()?;
        let mut statement = conn
            .prepare("SELECT entity_type, COUNT(DISTINCT batch_id) FROM sync_queue WHERE status = 'pending' GROUP BY entity_type")
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
            })
            .map_err(|err| err.to_string())?;
        let mut sales = 0;
        let mut returns = 0;
        let mut cash = 0;
        for row in rows {
            let (kind, count) = row.map_err(|err| err.to_string())?;
            match kind.as_str() {
                "sale" => sales = count,
                "sale_return" => returns = count,
                "cash_movement" => cash = count,
                _ => {}
            }
        }
        Ok((sales, returns, cash))
    }

    /// Keeps the register that created each waiting batch. Later sync sends that id, not the new till's.
    pub fn preserve_pending_identity(&self, register_id: &str) -> Result<(), String> {
        if register_id.trim().is_empty() {
            return Ok(());
        }
        let conn = self.lock()?;
        conn.execute(
            "UPDATE sync_queue SET origin_device_id = ?1 WHERE status = 'pending' AND origin_device_id = ''",
            params![register_id],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    }

    pub fn preserved_device_id(&self, batch_id: &str) -> Result<String, String> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COALESCE(MAX(origin_device_id), '') FROM sync_queue WHERE batch_id = ?1 AND origin_device_id != ''",
            params![batch_id],
            |row| row.get(0),
        )
        .or_else(|err| match err {
            rusqlite::Error::QueryReturnedNoRows => Ok(String::new()),
            other => Err(other.to_string()),
        })
    }

    pub fn pending_export_rows(&self) -> Result<Vec<(String, String, String, String)>, String> {
        let conn = self.lock()?;
        let mut statement = conn
            .prepare(
                "SELECT entity_type, idempotency_key, occurred_at, payload FROM sync_queue WHERE status = 'pending' ORDER BY rowid",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map([], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|err| err.to_string())
    }

    pub fn pending_count(&self) -> Result<i64, String> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COUNT(DISTINCT batch_id) FROM sync_queue WHERE status = 'pending'",
            [],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())
    }

    /// Stored send failures for rows that are still waiting, stopped, or rejected.
    pub fn waiting_sync_errors(&self) -> Result<Vec<String>, String> {
        self.read(|conn| {
            let mut statement = conn
                .prepare(
                    "SELECT last_error FROM sync_queue
                     WHERE status IN ('pending', 'failed', 'needs_attention', 'conflict', 'rejected')
                       AND last_error IS NOT NULL
                       AND TRIM(last_error) != ''
                     GROUP BY last_error
                     ORDER BY MIN(rowid)",
                )
                .map_err(|err| err.to_string())?;
            let rows = statement
                .query_map([], |row| row.get::<_, String>(0))
                .map_err(|err| err.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|err| err.to_string())?;
            Ok(rows)
        })
    }

    pub fn batch_status(&self, batch_id: &str) -> Result<Option<BatchStatus>, String> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT status, last_error FROM sync_queue WHERE batch_id = ?1 ORDER BY rowid DESC LIMIT 1",
            params![batch_id],
            |row| {
                Ok(BatchStatus {
                    status: row.get(0)?,
                    error: row.get(1)?,
                })
            },
        )
        .map(Some)
        .or_else(|err| match err {
            rusqlite::Error::QueryReturnedNoRows => Ok(None),
            other => Err(other),
        })
        .map_err(|err| err.to_string())
    }

    /// Pending rows that already failed eight times stop auto-retrying.
    pub fn promote_exhausted(&self) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE sync_queue SET status = 'needs_attention'
             WHERE status IN ('pending', 'failed') AND attempts >= ?1",
            params![crate::sync_retry::ATTENTION_AFTER],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    }

    pub fn mark_batch(
        &self,
        batch_id: &str,
        status: &str,
        error: Option<&str>,
    ) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE sync_queue SET status = ?1, last_error = ?2 WHERE batch_id = ?3",
            params![status, error, batch_id],
        )
        .map_err(|err| err.to_string())?;
        if matches!(status, "needs_attention" | "rejected" | "conflict" | "failed") {
            conn.execute(
                "UPDATE sync_queue SET attempts = attempts + 1, last_attempt_at = ?1 WHERE batch_id = ?2",
                params![utc_stamp(), batch_id],
            )
            .map_err(|err| err.to_string())?;
        }
        let outbox = match status {
            "synced" | "awaiting_review" => "synced",
            "conflict" | "rejected" | "needs_attention" | "failed" => "failed",
            _ => "",
        };
        if !outbox.is_empty() {
            conn.execute(
                "UPDATE sync_outbox SET sync_status = ?1, retry_count = retry_count + ?2
                 WHERE event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?3)",
                params![outbox, if outbox == "failed" { 1 } else { 0 }, batch_id],
            )
            .map_err(|err| err.to_string())?;
            if outbox == "synced" {
                crate::local_bills::note_synced(&conn, batch_id)?;
            } else if outbox == "failed" {
                let _ = conn.execute(
                    "UPDATE sales SET sync_status = 'failed'
                     WHERE invoice_uuid IN (
                        SELECT json_extract(payload, '$.client_sale_id') FROM sync_queue
                        WHERE batch_id = ?1 AND entity_type = 'sale'
                     )",
                    params![batch_id],
                );
            }
        }
        Ok(())
    }

    pub fn mark_outbox(&self, batch_id: &str, status: &str) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE sync_outbox SET sync_status = ?1
             WHERE event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?2)",
            params![status, batch_id],
        )
        .map_err(|err| err.to_string())?;
        if status == "in_flight" {
            let _ = conn.execute(
                "UPDATE sales SET sync_status = 'syncing'
                 WHERE invoice_uuid IN (
                    SELECT json_extract(payload, '$.client_sale_id') FROM sync_queue
                    WHERE batch_id = ?1 AND entity_type = 'sale'
                 ) AND sync_status = 'pending'",
                params![batch_id],
            );
        }
        Ok(())
    }

    /// Rewrites a rejected batch so the server sees `on_account` while this till keeps `credit`.
    pub fn prepare_outbound_batch(&self, batch_id: &str) -> Result<(), String> {
        self.transaction(|tx| {
            rewrite_idempotency_keys(tx, batch_id)?;
            let mut statement = tx
                .prepare("SELECT id, entity_type, payload FROM sync_queue WHERE batch_id = ?1")
                .map_err(|err| err.to_string())?;
            let rows = statement
                .query_map(params![batch_id], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?))
                })
                .map_err(|err| err.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|err| err.to_string())?;
            drop(statement);
            for (id, entity, payload) in &rows {
                if !matches!(entity.as_str(), "sale" | "sale_return" | "customer_ledger") {
                    continue;
                }
                let mut value: serde_json::Value = serde_json::from_str(payload).map_err(|err| err.to_string())?;
                normalize_outbound_payment(&mut value);
                if entity == "sale" || entity == "sale_return" {
                    attach_priced_options(tx, &mut value)?;
                }
                let encoded = serde_json::to_string(&value).map_err(|err| err.to_string())?;
                tx.execute("UPDATE sync_queue SET payload = ?1 WHERE id = ?2", params![encoded, id])
                    .map_err(|err| err.to_string())?;
            }
            let mut outbox = tx
                .prepare(
                    "SELECT event_uuid, entity_type, payload_json FROM sync_outbox
                     WHERE event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?1)
                        OR event_uuid IN (SELECT id || ':ledger' FROM sync_queue WHERE batch_id = ?1)",
                )
                .map_err(|err| err.to_string())?;
            let copies = outbox
                .query_map(params![batch_id], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?))
                })
                .map_err(|err| err.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|err| err.to_string())?;
            drop(outbox);
            for (event_uuid, entity, payload) in &copies {
                if !matches!(entity.as_str(), "sale" | "sale_return" | "customer_ledger") {
                    continue;
                }
                let mut value: serde_json::Value = serde_json::from_str(payload).map_err(|err| err.to_string())?;
                normalize_outbound_payment(&mut value);
                if entity == "sale" || entity == "sale_return" {
                    attach_priced_options(tx, &mut value)?;
                }
                let encoded = serde_json::to_string(&value).map_err(|err| err.to_string())?;
                tx.execute(
                    "UPDATE sync_outbox SET payload_json = ?1 WHERE event_uuid = ?2",
                    params![encoded, event_uuid],
                )
                .map_err(|err| err.to_string())?;
            }
            Ok(())
        })
    }

    /// Pull a rejected batch's timestamps back to the server clock and queue it again.
    /// Returns false when the batch is already stamped at `stamp`, or the server clock is not earlier.
    pub fn restamp_batch(&self, batch_id: &str, stamp: &str) -> Result<bool, String> {
        self.transaction(|tx| {
            let mut statement = tx
                .prepare("SELECT id, occurred_at, payload FROM sync_queue WHERE batch_id = ?1")
                .map_err(|err| err.to_string())?;
            let rows = statement
                .query_map(params![batch_id], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?,
                    ))
                })
                .map_err(|err| err.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|err| err.to_string())?;
            drop(statement);
            if rows.is_empty() {
                return Ok(false);
            }
            let stamp_key = &stamp[..stamp.len().min(19)];
            let ahead = rows.iter().any(|(_, occurred, _)| {
                let key = &occurred[..occurred.len().min(19)];
                key > stamp_key
            });
            if !ahead {
                return Ok(false);
            }
            for (id, _, payload) in &rows {
                let mut value: serde_json::Value =
                    serde_json::from_str(payload).map_err(|err| err.to_string())?;
                if let Some(object) = value.as_object_mut() {
                    for key in ["sold_at", "processed_at", "occurred_at"] {
                        if object.get(key).and_then(|item| item.as_str()).is_some() {
                            object.insert(key.to_string(), serde_json::Value::String(stamp.to_string()));
                        }
                    }
                }
                let encoded = serde_json::to_string(&value).map_err(|err| err.to_string())?;
                tx.execute(
                    "UPDATE sync_queue SET occurred_at = ?1, payload = ?2, status = 'pending', last_error = NULL
                     WHERE id = ?3",
                    params![stamp, encoded, id],
                )
                .map_err(|err| err.to_string())?;
            }
            Ok(true)
        })
    }

    /// Shifts are counted in the business currency. A register that queued one under the seed currency
    /// (before settings had synced) is rewritten and queued again. Returns false when nothing changed.
    pub fn relabel_shift_currency(&self, batch_id: &str, currency: &str) -> Result<bool, String> {
        let code = currency.trim().to_ascii_uppercase();
        if code.len() != 3 {
            return Ok(false);
        }
        self.transaction(|tx| {
            let mut statement = tx
                .prepare("SELECT id, entity_type, payload FROM sync_queue WHERE batch_id = ?1")
                .map_err(|err| err.to_string())?;
            let rows = statement
                .query_map(params![batch_id], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?))
                })
                .map_err(|err| err.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|err| err.to_string())?;
            drop(statement);
            let mut changed = false;
            for (id, entity, payload) in &rows {
                if entity != "register_shift" && entity != "cash_movement" {
                    continue;
                }
                let mut value: serde_json::Value = serde_json::from_str(payload).map_err(|err| err.to_string())?;
                let Some(object) = value.as_object_mut() else {
                    continue;
                };
                let current = object.get("currency").and_then(|item| item.as_str()).unwrap_or("");
                if current.eq_ignore_ascii_case(&code) {
                    continue;
                }
                object.insert("currency".into(), serde_json::Value::String(code.clone()));
                let shift_id = if entity == "register_shift" {
                    object.get("id").and_then(|item| item.as_str()).map(str::to_string)
                } else {
                    object.get("shift_id").and_then(|item| item.as_str()).map(str::to_string)
                };
                let encoded = serde_json::to_string(&value).map_err(|err| err.to_string())?;
                tx.execute(
                    "UPDATE sync_queue SET payload = ?1, status = 'pending', last_error = NULL WHERE id = ?2",
                    params![encoded, id],
                )
                .map_err(|err| err.to_string())?;
                if let Some(shift_id) = shift_id {
                    tx.execute(
                        "UPDATE local_shifts SET currency = ?1 WHERE id = ?2",
                        params![code, shift_id],
                    )
                    .map_err(|err| err.to_string())?;
                }
                changed = true;
            }
            Ok(changed)
        })
    }

    pub fn record_failure(&self, batch_id: &str, message: &str) -> Result<(), String> {
        let conn = self.lock()?;
        let attempted_at = utc_stamp();
        conn.execute(
            "UPDATE sync_queue SET attempts = attempts + 1, last_error = ?1, last_attempt_at = ?2 WHERE batch_id = ?3",
            params![message, attempted_at, batch_id],
        )
        .map_err(|err| err.to_string())?;
        conn.execute(
            "UPDATE sync_queue SET status = 'needs_attention'
             WHERE batch_id = ?1 AND status = 'pending' AND attempts >= ?2",
            params![batch_id, crate::sync_retry::ATTENTION_AFTER],
        )
        .map_err(|err| err.to_string())?;
        conn.execute(
            "UPDATE sync_outbox SET sync_status = 'pending', retry_count = retry_count + 1
             WHERE event_uuid IN (SELECT id FROM sync_queue WHERE batch_id = ?1)",
            params![batch_id],
        )
        .map_err(|err| err.to_string())?;
        let _ = conn.execute(
            "UPDATE sales SET sync_status = 'pending'
             WHERE sync_status = 'syncing' AND invoice_uuid IN (
                SELECT json_extract(payload, '$.client_sale_id') FROM sync_queue
                WHERE batch_id = ?1 AND entity_type = 'sale'
             )",
            params![batch_id],
        );
        Ok(())
    }

    pub fn upsert_cached_user(
        &self,
        profile: &CashierProfile,
        pin_hash: &str,
        now: i64,
    ) -> Result<(), String> {
        let permissions =
            serde_json::to_string(&profile.permissions).map_err(|err| err.to_string())?;
        let addon_modules =
            serde_json::to_string(&profile.addon_modules).map_err(|err| err.to_string())?;
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(|err| err.to_string())?;
        tx.execute(
            "DELETE FROM cached_users WHERE username = ?1 AND user_id <> ?2",
            params![profile.username, profile.id],
        )
        .map_err(|err| err.to_string())?;
        tx.execute(
            "INSERT INTO cached_users (user_id, username, full_name, store_id, role_name, permissions, pin_hash, failed_attempts, locked_until, updated_at, max_discount_bps, addon_modules)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, NULL, ?8, ?9, ?10)
             ON CONFLICT(user_id) DO UPDATE SET
                username = excluded.username,
                full_name = excluded.full_name,
                store_id = excluded.store_id,
                role_name = excluded.role_name,
                permissions = excluded.permissions,
                pin_hash = excluded.pin_hash,
                failed_attempts = 0,
                locked_until = NULL,
                updated_at = excluded.updated_at,
                max_discount_bps = excluded.max_discount_bps,
                addon_modules = excluded.addon_modules",
            params![
                profile.id,
                profile.username,
                profile.full_name,
                profile.store_id,
                profile.role_name,
                permissions,
                pin_hash,
                now,
                profile.max_discount_bps,
                addon_modules
            ],
        )
        .map_err(|err| err.to_string())?;
        tx.commit().map_err(|err| err.to_string())
    }

    pub fn local_meta(&self, key: &str) -> Result<Option<String>, String> {
        let conn = self.lock()?;
        match conn.query_row(
            "SELECT value FROM local_meta WHERE key = ?1",
            params![key],
            |row| row.get(0),
        ) {
            Ok(value) => Ok(Some(value)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(err) => Err(err.to_string()),
        }
    }

    pub fn set_local_meta(&self, key: &str, value: &str) -> Result<(), String> {
        self.lock()?
            .execute(
                "INSERT INTO local_meta (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![key, value],
            )
            .map_err(|err| err.to_string())?;
        Ok(())
    }

    /// Stores cashiers pulled while online. Lockouts stay, and people missing from this branch can no longer unlock.
    pub fn replace_synced_staff(
        &self,
        store_id: &str,
        rows: &[SyncedStaff],
        now: i64,
    ) -> Result<(), String> {
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(|err| err.to_string())?;
        for row in rows {
            if row.user_id.is_empty() || row.username.is_empty() || row.pin_hash.is_empty() {
                continue;
            }
            tx.execute(
                "DELETE FROM cached_users WHERE username = ?1 AND user_id <> ?2",
                params![row.username, row.user_id],
            )
            .map_err(|err| err.to_string())?;
            tx.execute(
                "INSERT INTO cached_users (
                    user_id, username, full_name, store_id, role_name, permissions, pin_hash,
                    failed_attempts, locked_until, updated_at, max_discount_bps, addon_modules,
                    provisioning_status, is_active
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, NULL, ?8, ?9, '[]', 'accepted', ?10)
                 ON CONFLICT(user_id) DO UPDATE SET
                    username = excluded.username,
                    full_name = excluded.full_name,
                    store_id = excluded.store_id,
                    role_name = excluded.role_name,
                    permissions = excluded.permissions,
                    pin_hash = excluded.pin_hash,
                    updated_at = excluded.updated_at,
                    max_discount_bps = excluded.max_discount_bps,
                    is_active = excluded.is_active,
                    provisioning_status = 'accepted'",
                params![
                    row.user_id,
                    row.username,
                    row.full_name,
                    row.store_id,
                    row.role_name,
                    row.permissions,
                    row.pin_hash,
                    now,
                    row.max_discount_bps,
                    i64::from(row.is_active),
                ],
            )
            .map_err(|err| err.to_string())?;
        }
        if !store_id.is_empty() {
            let mut keep = rows
                .iter()
                .filter(|row| !row.user_id.is_empty())
                .map(|row| row.user_id.clone())
                .collect::<Vec<_>>();
            if keep.is_empty() {
                keep.push(String::new());
            }
            let marks = keep.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
            let sql = format!(
                "UPDATE cached_users SET is_active = 0
                 WHERE provisioning_status IN ('accepted', 'server')
                   AND (store_id IS NULL OR store_id = '' OR store_id = ?)
                   AND user_id NOT IN ({marks})"
            );
            let mut statement = tx.prepare(&sql).map_err(|err| err.to_string())?;
            let mut values: Vec<&dyn rusqlite::types::ToSql> = Vec::with_capacity(keep.len() + 1);
            values.push(&store_id);
            for id in &keep {
                values.push(id);
            }
            statement
                .execute(values.as_slice())
                .map_err(|err| err.to_string())?;
            drop(statement);
        }
        tx.commit().map_err(|err| err.to_string())
    }

    /// Replaces the cached permission list after the server reports a role change. The PIN verifier stays.
    pub fn replace_cached_permissions(
        &self,
        user_id: &str,
        permissions: &[String],
    ) -> Result<(), String> {
        let encoded = serde_json::to_string(permissions).map_err(|err| err.to_string())?;
        self.lock()?
            .execute(
                "UPDATE cached_users SET permissions = ?1 WHERE user_id = ?2",
                params![encoded, user_id],
            )
            .map_err(|err| err.to_string())?;
        Ok(())
    }

    pub fn cached_user_by_id(&self, user_id: &str) -> Result<Option<CachedUser>, String> {
        let conn = self.lock()?;
        conn.query_row(
            &format!("SELECT {CACHED_USER_COLUMNS} FROM cached_users WHERE user_id = ?1"),
            params![user_id],
            cached_user_row,
        )
        .map(Some)
        .or_else(|err| match err {
            rusqlite::Error::QueryReturnedNoRows => Ok(None),
            other => Err(other),
        })
        .map_err(|err| err.to_string())
    }

    pub fn replace_cashier_directory(
        &self,
        scope: &str,
        rows: &[CashierDirectoryRow],
    ) -> Result<(), String> {
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(|err| err.to_string())?;
        tx.execute("DELETE FROM cashier_directory", [])
            .map_err(|err| err.to_string())?;
        for row in rows {
            tx.execute(
                "INSERT INTO cashier_directory (scope_store, user_id, display_name, initials, role_label, avatar_url)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    scope,
                    row.user_id,
                    row.display_name,
                    row.initials,
                    row.role_label,
                    row.avatar_url
                ],
            )
            .map_err(|err| err.to_string())?;
        }
        tx.commit().map_err(|err| err.to_string())
    }

    pub fn list_cashier_directory(&self, scope: &str) -> Result<Vec<CashierDirectoryRow>, String> {
        let conn = self.lock()?;
        let mut statement = conn
            .prepare(
                "SELECT user_id, display_name, initials, role_label, avatar_url
                 FROM cashier_directory WHERE scope_store = ?1 ORDER BY display_name",
            )
            .map_err(|err| err.to_string())?;
        let rows = statement
            .query_map(params![scope], |row| {
                Ok(CashierDirectoryRow {
                    user_id: row.get(0)?,
                    display_name: row.get(1)?,
                    initials: row.get(2)?,
                    role_label: row.get(3)?,
                    avatar_url: row.get(4)?,
                })
            })
            .map_err(|err| err.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|err| err.to_string())
    }

    pub fn cached_user(&self, username: &str) -> Result<Option<CachedUser>, String> {
        let conn = self.lock()?;
        conn.query_row(
            &format!("SELECT {CACHED_USER_COLUMNS} FROM cached_users WHERE username = ?1"),
            params![username],
            cached_user_row,
        )
        .map(Some)
        .or_else(|err| match err {
            rusqlite::Error::QueryReturnedNoRows => Ok(None),
            other => Err(other),
        })
        .map_err(|err| err.to_string())
    }

    pub fn record_cached_failure(
        &self,
        username: &str,
        attempts: i64,
        locked_until: Option<i64>,
    ) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE cached_users SET failed_attempts = ?1, locked_until = ?2 WHERE username = ?3",
            params![attempts, locked_until, username],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    }

    pub fn remove_cached_user(&self, username: &str) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute(
            "DELETE FROM cached_users WHERE username = ?1",
            params![username],
        )
        .map_err(|err| err.to_string())?;
        Ok(())
    }

    fn lock(&self) -> Result<std::sync::MutexGuard<'_, Connection>, String> {
        self.conn.lock().map_err(|err| err.to_string())
    }

    /// Who is unlocked on this register. The PIN hash stays out of this row.
    /// The access token is stored so a restart can keep calling user-only routes.
    pub fn save_register_session(
        &self,
        user: &CashierProfile,
        mode: &str,
        unlocked_at: i64,
        access_token: Option<&str>,
    ) -> Result<(), String> {
        let user_json = serde_json::to_string(user).map_err(|err| err.to_string())?;
        let token = access_token
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string);
        self.lock()?
            .execute(
                "INSERT INTO register_session (id, user_json, mode, unlocked_at, access_token)
                 VALUES (1, ?1, ?2, ?3, ?4)
                 ON CONFLICT(id) DO UPDATE SET
                   user_json = excluded.user_json,
                   mode = excluded.mode,
                   unlocked_at = excluded.unlocked_at,
                   access_token = COALESCE(excluded.access_token, register_session.access_token)",
                params![user_json, mode, unlocked_at, token],
            )
            .map_err(|err| err.to_string())?;
        Ok(())
    }

    pub fn load_register_session(
        &self,
    ) -> Result<Option<(CashierProfile, String, i64, Option<String>)>, String> {
        let conn = self.lock()?;
        let mut statement = conn
            .prepare(
                "SELECT user_json, mode, unlocked_at, access_token FROM register_session WHERE id = 1",
            )
            .map_err(|err| err.to_string())?;
        let mut rows = statement.query([]).map_err(|err| err.to_string())?;
        let Some(row) = rows.next().map_err(|err| err.to_string())? else {
            return Ok(None);
        };
        let encoded: String = row.get(0).map_err(|err| err.to_string())?;
        let user = serde_json::from_str(&encoded).map_err(|err| err.to_string())?;
        let mode: String = row.get(1).map_err(|err| err.to_string())?;
        let unlocked_at: i64 = row.get(2).map_err(|err| err.to_string())?;
        let access_token: Option<String> = row.get(3).map_err(|err| err.to_string())?;
        let access_token = access_token
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());
        Ok(Some((user, mode, unlocked_at, access_token)))
    }

    pub fn clear_register_session(&self) -> Result<(), String> {
        self.lock()?
            .execute("DELETE FROM register_session", [])
            .map_err(|err| err.to_string())?;
        Ok(())
    }

    pub fn read_catalogue_preference(
        &self,
        tenant_id: &str,
        user_id: &str,
    ) -> Result<Option<StoredPreference>, String> {
        preference_scope(tenant_id, user_id)?;
        let conn = self.lock()?;
        let result = conn.query_row(
            "SELECT preference_value, updated_at, revision, dirty
             FROM user_preferences
             WHERE tenant_id = ?1 AND user_id = ?2 AND preference_key = 'product_catalogue_view'",
            params![tenant_id, user_id],
            |row| {
                Ok(StoredPreference {
                    value: row.get(0)?,
                    updated_at: row.get(1)?,
                    revision: row.get(2)?,
                    dirty: row.get::<_, i64>(3)? != 0,
                })
            },
        );
        match result {
            Ok(row) => Ok(Some(row)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(err) => Err(err.to_string()),
        }
    }

    pub fn write_catalogue_preference(
        &self,
        tenant_id: &str,
        user_id: &str,
        value: &str,
        updated_at: &str,
        revision: i64,
        dirty: bool,
    ) -> Result<StoredPreference, String> {
        preference_scope(tenant_id, user_id)?;
        if !matches!(value, "grid" | "list" | "compact") {
            return Err("Choose grid, list, or compact.".into());
        }
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO user_preferences
                (tenant_id, user_id, preference_key, preference_value, updated_at, revision, dirty)
             VALUES (?1, ?2, 'product_catalogue_view', ?3, ?4, ?5, ?6)
             ON CONFLICT(tenant_id, user_id, preference_key) DO UPDATE SET
                preference_value = excluded.preference_value,
                updated_at = excluded.updated_at,
                revision = excluded.revision,
                dirty = excluded.dirty",
            params![
                tenant_id,
                user_id,
                value,
                updated_at,
                revision,
                if dirty { 1 } else { 0 }
            ],
        )
        .map_err(|err| err.to_string())?;
        Ok(StoredPreference {
            value: value.to_string(),
            updated_at: updated_at.to_string(),
            revision,
            dirty,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct StoredPreference {
    pub value: String,
    pub updated_at: String,
    pub revision: i64,
    pub dirty: bool,
}

fn preference_scope(tenant_id: &str, user_id: &str) -> Result<(), String> {
    if tenant_id.trim().is_empty() || user_id.trim().is_empty() {
        return Err("A catalogue preference needs a store and a cashier.".into());
    }
    if tenant_id.chars().any(|c| c.is_control()) || user_id.chars().any(|c| c.is_control()) {
        return Err("A catalogue preference needs a store and a cashier.".into());
    }
    Ok(())
}

fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            store_id TEXT NOT NULL,
            sku TEXT NOT NULL UNIQUE,
            barcode TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price_cents INTEGER NOT NULL,
            currency TEXT NOT NULL,
            is_serialized INTEGER NOT NULL,
            stock_quantity INTEGER NOT NULL,
            model_number TEXT,
            brand TEXT
        );
        CREATE TABLE IF NOT EXISTS sync_queue (
            id TEXT PRIMARY KEY,
            batch_id TEXT NOT NULL,
            idempotency_key TEXT NOT NULL UNIQUE,
            entity_type TEXT NOT NULL,
            operation TEXT NOT NULL,
            payload TEXT NOT NULL,
            occurred_at TEXT NOT NULL,
            status TEXT NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0,
            last_error TEXT,
            last_attempt_at TEXT,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS terminal_allocations (
            allocation_id TEXT PRIMARY KEY,
            product_id TEXT NOT NULL,
            quantity_allocated INTEGER NOT NULL,
            quantity_consumed INTEGER NOT NULL,
            last_sequence INTEGER NOT NULL,
            status TEXT NOT NULL,
            payload TEXT NOT NULL,
            signature TEXT NOT NULL,
            key_id TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS cached_users (
            user_id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            full_name TEXT NOT NULL,
            store_id TEXT,
            role_name TEXT NOT NULL,
            permissions TEXT NOT NULL,
            pin_hash TEXT NOT NULL,
            failed_attempts INTEGER NOT NULL DEFAULT 0,
            locked_until INTEGER,
            updated_at INTEGER NOT NULL
        );
        ",
    )
    .map_err(|err| err.to_string())?;

    for column in ["model_number", "brand"] {
        if !has_column(conn, "products", column)? {
            conn.execute_batch(&format!("ALTER TABLE products ADD COLUMN {column} TEXT;"))
                .map_err(|err| err.to_string())?;
        }
    }
    for (column, definition) in [
        ("min_order_quantity", "INTEGER NOT NULL DEFAULT 1"),
        ("sellable_units", "TEXT NOT NULL DEFAULT '[\"PIECE\"]'"),
        ("prices_json", "TEXT NOT NULL DEFAULT '[]'"),
        ("tax_category", "TEXT NOT NULL DEFAULT 'STANDARD'"),
        ("is_open_price", "INTEGER NOT NULL DEFAULT 0"),
        ("origin", "TEXT NOT NULL DEFAULT 'seed'"),
        ("is_service", "INTEGER NOT NULL DEFAULT 0"),
        ("product_model_id", "TEXT"),
        ("model_name", "TEXT"),
        ("variant_json", "TEXT NOT NULL DEFAULT '{}'"),
        ("sold_by_weight", "INTEGER NOT NULL DEFAULT 0"),
        ("plu_code", "TEXT"),
        ("tare_grams", "INTEGER NOT NULL DEFAULT 0"),
        ("nearest_expiry", "TEXT"),
        ("units_json", "TEXT NOT NULL DEFAULT '[]'"),
        ("has_recipe", "INTEGER NOT NULL DEFAULT 0"),
        ("is_ingredient", "INTEGER NOT NULL DEFAULT 0"),
        ("price_lists_json", "TEXT NOT NULL DEFAULT '[]'"),
        ("image_url", "TEXT"),
        ("thumb_url", "TEXT"),
        ("season", "TEXT"),
        ("collection", "TEXT"),
        ("gender", "TEXT"),
        ("compare_at_cents", "INTEGER"),
        ("is_active", "INTEGER NOT NULL DEFAULT 1"),
        ("price_includes_tax", "INTEGER NOT NULL DEFAULT 0"),
        ("sell_without_recipe", "INTEGER NOT NULL DEFAULT 0"),
    ] {
        if !has_column(conn, "products", column)? {
            conn.execute_batch(&format!(
                "ALTER TABLE products ADD COLUMN {column} {definition};"
            ))
            .map_err(|err| err.to_string())?;
        }
    }
    if !has_column(conn, "cached_users", "max_discount_bps")? {
        conn.execute_batch("ALTER TABLE cached_users ADD COLUMN max_discount_bps INTEGER;")
            .map_err(|err| err.to_string())?;
    }
    if !has_column(conn, "cached_users", "provisioning_status")? {
        conn.execute_batch(
            "ALTER TABLE cached_users ADD COLUMN provisioning_status TEXT NOT NULL DEFAULT 'server';",
        )
        .map_err(|err| err.to_string())?;
    }
    if !has_column(conn, "cached_users", "is_active")? {
        conn.execute_batch(
            "ALTER TABLE cached_users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;",
        )
        .map_err(|err| err.to_string())?;
    }
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS staff_provisioning (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            operation TEXT NOT NULL,
            payload TEXT NOT NULL,
            status TEXT NOT NULL,
            last_error TEXT,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS staff_audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            actor_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            operation TEXT NOT NULL,
            status TEXT NOT NULL,
            created_at TEXT NOT NULL
        );",
    )
    .map_err(|err| err.to_string())?;
    for (column, definition) in [
        ("tenant_id", "TEXT NOT NULL DEFAULT ''"),
        ("origin_terminal_id", "TEXT NOT NULL DEFAULT ''"),
        ("schema_version", "INTEGER NOT NULL DEFAULT 1"),
        ("base_version", "TEXT"),
    ] {
        if !has_column(conn, "staff_provisioning", column)? {
            conn.execute_batch(&format!(
                "ALTER TABLE staff_provisioning ADD COLUMN {column} {definition};"
            ))
            .map_err(|err| err.to_string())?;
        }
    }
    if !has_column(conn, "cached_users", "addon_modules")? {
        conn.execute_batch(
            "ALTER TABLE cached_users ADD COLUMN addon_modules TEXT NOT NULL DEFAULT '[]';",
        )
        .map_err(|err| err.to_string())?;
    }
    if !has_column(conn, "sync_queue", "last_attempt_at")? {
        conn.execute_batch("ALTER TABLE sync_queue ADD COLUMN last_attempt_at TEXT;")
            .map_err(|err| err.to_string())?;
    }
    if !has_column(conn, "sync_queue", "batch_id")? {
        conn.execute_batch(
            "ALTER TABLE sync_queue ADD COLUMN batch_id TEXT;
             UPDATE sync_queue SET batch_id = id WHERE batch_id IS NULL;",
        )
        .map_err(|err| err.to_string())?;
    }
    conn.execute_batch(
        "CREATE INDEX IF NOT EXISTS ix_sync_queue_batch ON sync_queue (batch_id, status);
         CREATE TABLE IF NOT EXISTS cashier_directory (
            scope_store TEXT NOT NULL,
            user_id TEXT NOT NULL,
            display_name TEXT NOT NULL,
            initials TEXT NOT NULL,
            role_label TEXT NOT NULL,
            avatar_url TEXT,
            PRIMARY KEY (scope_store, user_id)
         );
         CREATE TABLE IF NOT EXISTS register_session (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            user_json TEXT NOT NULL,
            mode TEXT NOT NULL,
            unlocked_at INTEGER NOT NULL,
            access_token TEXT
         );
         CREATE TABLE IF NOT EXISTS user_preferences (
            tenant_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            preference_key TEXT NOT NULL,
            preference_value TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            revision INTEGER NOT NULL,
            dirty INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (tenant_id, user_id, preference_key)
         );
         CREATE TABLE IF NOT EXISTS bootstrap_state (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            schema_version INTEGER NOT NULL,
            generation INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL,
            snapshot_id TEXT,
            last_seq INTEGER NOT NULL DEFAULT 0,
            cursor TEXT,
            last_error TEXT
         );
         CREATE TABLE IF NOT EXISTS bootstrap_stage (
            generation INTEGER NOT NULL,
            id TEXT NOT NULL,
            payload TEXT NOT NULL,
            PRIMARY KEY (generation, id)
         );
         CREATE TABLE IF NOT EXISTS register_menu (
            record_id TEXT PRIMARY KEY,
            operation TEXT NOT NULL,
            payload TEXT,
            seq INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS register_floor (
            record_id TEXT PRIMARY KEY,
            operation TEXT NOT NULL,
            payload TEXT,
            seq INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS local_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
         );",
    )
    .map_err(|err| err.to_string())?;
    if !has_column(conn, "register_session", "access_token")? {
        conn.execute_batch("ALTER TABLE register_session ADD COLUMN access_token TEXT;")
            .map_err(|err| err.to_string())?;
    }
    Ok(())
}

fn replace_config(
    tx: &rusqlite::Transaction<'_>,
    table: &str,
    rows: &[(String, String)],
) -> Result<(), String> {
    if table != "register_menu" && table != "register_floor" {
        return Err("unknown config dataset".to_string());
    }
    tx.execute(&format!("DELETE FROM {table}"), [])
        .map_err(|err| err.to_string())?;
    for (id, payload) in rows {
        upsert_config(tx, table, id, "upsert", Some(payload), 0)?;
    }
    Ok(())
}

fn upsert_config(
    tx: &rusqlite::Transaction<'_>,
    table: &str,
    id: &str,
    operation: &str,
    payload: Option<&str>,
    seq: i64,
) -> Result<(), String> {
    if id.is_empty() {
        return Ok(());
    }
    tx.execute(
        &format!(
            "INSERT INTO {table} (record_id, operation, payload, seq) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(record_id) DO UPDATE SET operation = excluded.operation, payload = excluded.payload, seq = excluded.seq
             WHERE excluded.seq >= {table}.seq"
        ),
        params![id, operation, payload, seq],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn floor_has_pending_ticket(
    tx: &rusqlite::Transaction<'_>,
    record_id: &str,
) -> Result<bool, String> {
    let needle = format!("%\"table_id\":\"{record_id}\"%");
    let found: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM sync_outbox
             WHERE sync_status IN ('pending', 'in_flight')
               AND (entity_uuid = ?1 OR payload_json LIKE ?2)",
            params![record_id, needle],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    Ok(found > 0)
}

fn floor_is_other_branch(store_id: &str, payload: Option<&str>) -> bool {
    if store_id.is_empty() {
        return false;
    }
    let Some(text) = payload else {
        return true;
    };
    let Ok(value) = serde_json::from_str::<serde_json::Value>(text) else {
        return true;
    };
    value
        .get("store_id")
        .and_then(|item| item.as_str())
        .is_none_or(|owner| owner != store_id)
}

struct Portion {
    id: String,
    price: i64,
    position: i64,
    name: String,
}

fn portion_from(value: &serde_json::Value) -> Option<Portion> {
    if value.get("is_active").and_then(|item| item.as_bool()) == Some(false) {
        return None;
    }
    let id = value
        .get("id")
        .and_then(|item| item.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    if id.is_empty() {
        return None;
    }
    Some(Portion {
        id,
        price: value
            .get("price_cents")
            .and_then(|item| item.as_i64())
            .unwrap_or(0),
        position: value
            .get("position")
            .and_then(|item| item.as_i64())
            .unwrap_or(0),
        name: value
            .get("name")
            .and_then(|item| item.as_str())
            .unwrap_or("")
            .to_string(),
    })
}

fn menu_portions(tx: &rusqlite::Transaction<'_>, product_id: &str) -> Vec<Portion> {
    let mut found: Vec<Portion> = Vec::new();
    let cached: Option<String> = tx
        .query_row("SELECT body FROM menu_cache WHERE id = 1", [], |row| {
            row.get(0)
        })
        .optional()
        .ok()
        .flatten();
    if let Some(raw) = cached {
        if let Ok(body) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(rows) = body
                .get("price_options")
                .and_then(|item| item.get(product_id))
                .and_then(|item| item.as_array())
            {
                found.extend(rows.iter().filter_map(portion_from));
            }
        }
    }
    if found.len() < 2 {
        if let Ok(mut statement) = tx.prepare(
            "SELECT payload FROM register_menu WHERE operation != 'delete' AND payload IS NOT NULL",
        ) {
            if let Ok(rows) = statement.query_map([], |row| row.get::<_, String>(0)) {
                for raw in rows.flatten() {
                    let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) else {
                        continue;
                    };
                    if value.get("kind").and_then(|item| item.as_str()) != Some("price_option") {
                        continue;
                    }
                    if value.get("product_id").and_then(|item| item.as_str()) != Some(product_id) {
                        continue;
                    }
                    if let Some(portion) = portion_from(&value) {
                        if !found.iter().any(|item| item.id == portion.id) {
                            found.push(portion);
                        }
                    }
                }
            }
        }
    }
    found
}

fn line_base(item: &serde_json::Value) -> i64 {
    let listed = item
        .get("list_price_cents")
        .and_then(|value| value.as_i64())
        .or_else(|| {
            item.get("unit_price_cents")
                .and_then(|value| value.as_i64())
        })
        .unwrap_or(0);
    let extras = ["modifiers", "components"]
        .into_iter()
        .filter_map(|key| item.get(key).and_then(|value| value.as_array()))
        .flatten()
        .map(|choice| {
            choice
                .get("price_delta_cents")
                .or_else(|| choice.get("surcharge_cents"))
                .and_then(|value| value.as_i64())
                .unwrap_or(0)
        })
        .sum::<i64>();
    listed - extras
}

/// A line that omitted its portion is filled from the menu cached on this till.
/// An option priced at zero uses the item's own price. The charged amount is not changed.
fn attach_priced_options(
    tx: &rusqlite::Transaction<'_>,
    payload: &mut serde_json::Value,
) -> Result<(), String> {
    let invoice_id = payload
        .get("id")
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .to_string();
    let Some(items) = payload
        .get_mut("items")
        .and_then(|value| value.as_array_mut())
    else {
        return Ok(());
    };
    for item in items {
        let existing = item
            .get("price_option_id")
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .trim();
        if !existing.is_empty() {
            continue;
        }
        let product_id = item
            .get("product_id")
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .to_string();
        if product_id.is_empty() {
            continue;
        }
        let item_id = item
            .get("id")
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .to_string();
        let stored: Option<String> = if item_id.is_empty() {
            None
        } else {
            tx.query_row(
                "SELECT price_option_id FROM sale_items WHERE item_uuid = ?1 AND price_option_id != ''",
                params![item_id],
                |row| row.get(0),
            )
            .optional()
            .unwrap_or(None)
        };
        if let Some(option_id) = stored.filter(|value| !value.is_empty()) {
            if let Some(object) = item.as_object_mut() {
                object.insert(
                    "price_option_id".into(),
                    serde_json::Value::String(option_id),
                );
            }
            continue;
        }
        let portions = menu_portions(tx, &product_id);
        if portions.len() < 2 {
            continue;
        }
        let shelf: i64 = tx
            .query_row(
                "SELECT price_cents FROM products WHERE id = ?1",
                params![product_id],
                |row| row.get(0),
            )
            .optional()
            .unwrap_or(None)
            .unwrap_or(0);
        let base = line_base(item);
        let effective = |price: i64| if price > 0 { price } else { shelf };
        let matches: Vec<&Portion> = portions
            .iter()
            .filter(|portion| effective(portion.price) == base)
            .collect();
        let chosen = if matches.len() == 1 {
            Some(matches[0])
        } else if matches.is_empty() && shelf > 0 && base == shelf {
            portions
                .iter()
                .min_by_key(|portion| (portion.position, portion.name.as_str()))
        } else {
            None
        };
        let Some(chosen) = chosen else {
            continue;
        };
        if let Some(object) = item.as_object_mut() {
            object.insert(
                "price_option_id".into(),
                serde_json::Value::String(chosen.id.clone()),
            );
        }
        if !invoice_id.is_empty() && !item_id.is_empty() {
            let _ = tx.execute(
                "UPDATE sale_items SET price_option_id = ?1 WHERE item_uuid = ?2 AND invoice_uuid = ?3",
                params![chosen.id, item_id, invoice_id],
            );
        }
    }
    Ok(())
}

/// The till says `credit`. The server stores that receivable as `on_account`.
pub fn normalize_outbound_payment(payload: &mut serde_json::Value) {
    let Some(object) = payload.as_object_mut() else {
        return;
    };
    if let Some(method) = object.get_mut("payment_method") {
        receivable_label(method);
    }
    if let Some(method) = object.get_mut("method") {
        receivable_label(method);
    }
    if let Some(serde_json::Value::Array(tenders)) = object.get_mut("tenders") {
        for tender in tenders {
            if let Some(method) = tender
                .as_object_mut()
                .and_then(|item| item.get_mut("method"))
            {
                receivable_label(method);
            }
        }
    }
}

fn receivable_label(value: &mut serde_json::Value) {
    if value.as_str() == Some("credit") {
        *value = serde_json::Value::String("on_account".into());
    }
}

fn idempotency_char(ch: char) -> bool {
    ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | ':' | '-')
}

/// Business Pro rejects anything outside `^[A-Za-z0-9._:-]+$`, and keys longer than 128.
/// A key that already uses those characters is left as stored, including the short keys
/// older tests and tills already queued.
pub fn sanitize_idempotency_key(raw: &str) -> String {
    let mut changed = false;
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        if idempotency_char(ch) {
            out.push(ch);
        } else {
            changed = true;
            out.push('-');
        }
    }
    if out.is_empty() {
        changed = true;
        out.push_str("sync-event");
    }
    if changed {
        while out.len() < 8 {
            out.push('-');
        }
    }
    if out.len() > 128 {
        let mut hash: u128 = 0;
        for byte in out.bytes() {
            hash = hash.wrapping_mul(16777619).wrapping_add(u128::from(byte));
        }
        let rendered = format!("{hash:x}");
        let suffix = if rendered.len() > 8 {
            &rendered[rendered.len() - 8..]
        } else {
            rendered.as_str()
        };
        out.truncate(119);
        out.push('-');
        out.push_str(suffix);
    }
    out
}

fn idempotency_key_ok(key: &str) -> bool {
    !key.is_empty() && key.len() <= 128 && key.chars().all(idempotency_char)
}

fn rewrite_idempotency_keys(tx: &rusqlite::Transaction<'_>, batch_id: &str) -> Result<(), String> {
    let mut statement = tx
        .prepare("SELECT id, idempotency_key FROM sync_queue WHERE batch_id = ?1")
        .map_err(|err| err.to_string())?;
    let rows = statement
        .query_map(params![batch_id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(statement);
    for (id, key) in rows {
        if idempotency_key_ok(&key) {
            continue;
        }
        let next = sanitize_idempotency_key(&key);
        if tx
            .execute(
                "UPDATE sync_queue SET idempotency_key = ?1 WHERE id = ?2",
                params![next, id],
            )
            .is_err()
        {
            let alt = sanitize_idempotency_key(&format!("{next}-{id}"));
            tx.execute(
                "UPDATE sync_queue SET idempotency_key = ?1 WHERE id = ?2",
                params![alt, id],
            )
            .map_err(|err| err.to_string())?;
        }
    }
    Ok(())
}

pub fn insert_events(
    tx: &rusqlite::Transaction<'_>,
    batch_id: &str,
    events: &[QueuedEvent],
) -> Result<(), String> {
    let created_at = events
        .first()
        .map(|event| event.occurred_at.clone())
        .unwrap_or_else(|| "1970-01-01T00:00:00Z".to_string());
    for event in events {
        let mut outbound = event.payload.clone();
        if matches!(
            event.entity_type.as_str(),
            "sale" | "sale_return" | "customer_ledger"
        ) {
            normalize_outbound_payment(&mut outbound);
        }
        if event.entity_type == "sale" || event.entity_type == "sale_return" {
            attach_priced_options(tx, &mut outbound)?;
        }
        let payload = serde_json::to_string(&outbound).map_err(|err| err.to_string())?;
        let idempotency_key = sanitize_idempotency_key(&event.idempotency_key);
        tx.execute(
            "INSERT INTO sync_queue (id, batch_id, idempotency_key, entity_type, operation, payload, occurred_at, status, attempts, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'pending', 0, ?8)",
            params![
                event.id,
                batch_id,
                idempotency_key,
                event.entity_type,
                event.operation,
                payload,
                event.occurred_at,
                created_at
            ],
        )
        .map_err(|err| err.to_string())?;
    }
    crate::local_bills::archive(tx, events)?;
    Ok(())
}

fn has_column(conn: &Connection, table: &str, column: &str) -> Result<bool, String> {
    conn.prepare(&format!(
        "SELECT 1 FROM pragma_table_info('{table}') WHERE name = ?1"
    ))
    .and_then(|mut statement| statement.exists(params![column]))
    .map_err(|err| err.to_string())
}

fn like_escape(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

fn compact(value: &str) -> String {
    value
        .chars()
        .filter(|c| !matches!(c, ' ' | '-' | '_' | '.' | '/'))
        .collect()
}

/// Removes the five bundled sample rows (USB-C Cable, Slim Silicone Case, Pixel 9, Misc accessory,
/// Repair labour). An empty till used to insert them, and a refresh then sold that sample catalogue
/// until the store download finished. Other locally created rows are left alone.
fn drop_bundled_demo(conn: &Connection) -> Result<(), String> {
    conn.execute(
        "DELETE FROM products WHERE id IN (
            '00000000-0000-4000-8000-000000000010',
            '00000000-0000-4000-8000-000000000011',
            '00000000-0000-4000-8000-000000000012',
            '00000000-0000-4000-8000-000000000013',
            '00000000-0000-4000-8000-000000000014'
        )",
        [],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

/// Updates the fields a catalogue edit publishes. Stock, photos, and the rest of the row stay.
fn merge_product_identity(
    tx: &Connection,
    id: &str,
    value: &serde_json::Value,
) -> Result<bool, String> {
    let exists: Option<i64> = tx
        .query_row("SELECT 1 FROM products WHERE id = ?1", params![id], |row| {
            row.get(0)
        })
        .optional()
        .map_err(|err| err.to_string())?;
    if exists.is_none() {
        return Ok(false);
    }
    let name = value
        .get("name")
        .and_then(|item| item.as_str())
        .unwrap_or("");
    if name.is_empty() {
        return Err("missing product name".to_string());
    }
    let sku = value.get("sku").and_then(|item| item.as_str());
    let barcode = value.get("barcode").and_then(|item| item.as_str());
    let category = value
        .get("category")
        .and_then(|item| item.as_str())
        .unwrap_or("");
    let price = value
        .get("price_cents")
        .and_then(|item| item.as_i64())
        .ok_or_else(|| "missing product price".to_string())?;
    let currency = value
        .get("currency")
        .and_then(|item| item.as_str())
        .unwrap_or("AED");
    let serialized = value
        .get("is_serialized")
        .and_then(|item| item.as_bool())
        .unwrap_or(false);
    let active = value
        .get("is_active")
        .and_then(|item| item.as_bool())
        .unwrap_or(true);
    tx.execute(
        "UPDATE products SET sku = COALESCE(?2, sku), barcode = COALESCE(?3, barcode), name = ?4,
         category = ?5, price_cents = ?6, currency = ?7, is_serialized = ?8, is_active = ?9 WHERE id = ?1",
        params![id, sku, barcode, name, category, price, currency, i64::from(serialized), i64::from(active)],
    )
    .map_err(|err| err.to_string())?;
    Ok(true)
}

fn insert_product(conn: &Connection, product: &ProductRow) -> Result<(), String> {
    insert_product_row(conn, product)?;
    crate::stock_local::remember_product(
        conn,
        &product.id,
        &product.name,
        product.stock_quantity,
        product.sold_by_weight,
    )
}

fn insert_product_row(conn: &Connection, product: &ProductRow) -> Result<(), String> {
    let units = serde_json::to_string(&product.sellable_units).map_err(|err| err.to_string())?;
    let prices = serde_json::to_string(&product.prices).map_err(|err| err.to_string())?;
    let variant =
        serde_json::to_string(&product.variant_attributes).map_err(|err| err.to_string())?;
    let unit_options =
        serde_json::to_string(&product.unit_options).map_err(|err| err.to_string())?;
    let price_lists = serde_json::to_string(&product.price_lists).map_err(|err| err.to_string())?;
    conn.execute(
        &format!(
            "INSERT INTO products ({PRODUCT_COLUMNS})
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22,
                     ?23, ?24, ?25, ?26, ?27, ?28, ?29, ?30, ?31, ?32, ?33, ?34, ?35, ?36, ?37, ?38, ?39)"
        ),
        params![
            product.id,
            product.store_id,
            product.sku,
            product.barcode,
            product.name,
            product.category,
            product.price_cents,
            product.currency,
            if product.is_serialized { 1 } else { 0 },
            product.stock_quantity,
            product.model_number,
            product.brand,
            product.min_order_quantity,
            units,
            prices,
            product.tax_category,
            if product.is_open_price { 1 } else { 0 },
            product.origin,
            if product.is_service { 1 } else { 0 },
            product.product_model_id,
            product.model_name,
            variant,
            if product.sold_by_weight { 1 } else { 0 },
            product.plu_code,
            product.tare_grams,
            product.nearest_expiry,
            unit_options,
            if product.has_recipe { 1 } else { 0 },
            if product.is_ingredient { 1 } else { 0 },
            price_lists,
            product.image_url,
            product.thumb_url,
            product.season,
            product.collection,
            product.gender,
            product.compare_at_cents,
            if product.is_active { 1 } else { 0 },
            if product.price_includes_tax { 1 } else { 0 },
            if product.sell_without_recipe { 1 } else { 0 }
        ],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn json_column<T: serde::de::DeserializeOwned>(
    row: &rusqlite::Row<'_>,
    index: usize,
    fallback: T,
) -> rusqlite::Result<T> {
    let raw: Option<String> = row.get(index)?;
    let Some(raw) = raw.filter(|text| !text.is_empty()) else {
        return Ok(fallback);
    };
    Ok(serde_json::from_str(&raw).unwrap_or(fallback))
}

fn text_column(row: &rusqlite::Row<'_>, index: usize) -> rusqlite::Result<String> {
    Ok(row.get::<_, Option<String>>(index)?.unwrap_or_default())
}

fn opt_text(row: &rusqlite::Row<'_>, index: usize) -> rusqlite::Result<Option<String>> {
    Ok(row
        .get::<_, Option<String>>(index)?
        .filter(|text| !text.is_empty()))
}

fn number_column(row: &rusqlite::Row<'_>, index: usize) -> rusqlite::Result<i64> {
    Ok(row.get::<_, Option<i64>>(index)?.unwrap_or(0))
}

fn flag_column(row: &rusqlite::Row<'_>, index: usize, default_on: bool) -> rusqlite::Result<bool> {
    Ok(match row.get::<_, Option<i64>>(index)? {
        Some(value) => value != 0,
        None => default_on,
    })
}

/// One incomplete catalogue row must not reject the rest of the menu.
fn read_product(row: &rusqlite::Row<'_>) -> rusqlite::Result<ProductRow> {
    Ok(ProductRow {
        id: text_column(row, 0)?,
        store_id: text_column(row, 1)?,
        sku: text_column(row, 2)?,
        barcode: text_column(row, 3)?,
        name: text_column(row, 4)?,
        category: text_column(row, 5)?,
        price_cents: number_column(row, 6)?,
        currency: text_column(row, 7)?,
        is_serialized: flag_column(row, 8, false)?,
        stock_quantity: number_column(row, 9)?,
        model_number: opt_text(row, 10)?,
        brand: opt_text(row, 11)?,
        min_order_quantity: number_column(row, 12)?.max(1),
        sellable_units: json_column(row, 13, piece_only())?,
        prices: json_column(row, 14, empty_list())?,
        tax_category: {
            let tax = text_column(row, 15)?;
            if tax.is_empty() {
                "STANDARD".to_string()
            } else {
                tax
            }
        },
        is_open_price: flag_column(row, 16, false)?,
        origin: {
            let origin = text_column(row, 17)?;
            if origin.is_empty() {
                "seed".to_string()
            } else {
                origin
            }
        },
        is_service: flag_column(row, 18, false)?,
        product_model_id: opt_text(row, 19)?,
        model_name: opt_text(row, 20)?,
        variant_attributes: json_column(row, 21, empty_object())?,
        sold_by_weight: flag_column(row, 22, false)?,
        plu_code: opt_text(row, 23)?,
        tare_grams: number_column(row, 24)?,
        nearest_expiry: opt_text(row, 25)?,
        unit_options: json_column(row, 26, empty_list())?,
        has_recipe: flag_column(row, 27, false)?,
        is_ingredient: flag_column(row, 28, false)?,
        price_lists: json_column(row, 29, empty_list())?,
        image_url: opt_text(row, 30)?,
        thumb_url: opt_text(row, 31)?,
        season: opt_text(row, 32)?,
        collection: opt_text(row, 33)?,
        gender: opt_text(row, 34)?,
        compare_at_cents: row.get(35)?,
        is_active: flag_column(row, 36, true)?,
        price_includes_tax: flag_column(row, 37, false)?,
        sell_without_recipe: flag_column(row, 38, false)?,
    })
}

/// A shared barcode or SKU must not abort the rest of the catalogue replace.
fn insert_product_available(conn: &Connection, product: &mut ProductRow) -> Result<(), String> {
    if product.sku.is_empty() {
        product.sku = format!("sku-{}", &product.id[..product.id.len().min(8)]);
    }
    if product.barcode.is_empty() {
        product.barcode = format!("bar-{}", &product.id[..product.id.len().min(8)]);
    }
    for _ in 0..3 {
        match insert_product(conn, product) {
            Ok(()) => return Ok(()),
            Err(err) if err.contains("UNIQUE") => {
                let suffix = &product.id[..product.id.len().min(8)];
                if err.contains("sku") {
                    product.sku = format!("{}-{suffix}", product.sku);
                } else if err.contains("barcode") {
                    product.barcode = format!("{}-{suffix}", product.barcode);
                } else {
                    product.sku = format!("{}-{suffix}", product.sku);
                    product.barcode = format!("{}-{suffix}", product.barcode);
                }
            }
            Err(err) => return Err(err),
        }
    }
    insert_product(conn, product)
}

fn utc_stamp() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_secs())
        .unwrap_or(0);
    let days = (secs / 86_400) as i64;
    let tod = secs % 86_400;
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if month <= 2 { y + 1 } else { y };
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}Z",
        tod / 3600,
        (tod % 3600) / 60,
        tod % 60
    )
}

#[cfg(test)]
mod idempotency_key_tests {
    use super::sanitize_idempotency_key;

    fn allowed(key: &str) -> bool {
        (8..=128).contains(&key.len())
            && key
                .chars()
                .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | ':' | '-'))
    }

    #[test]
    fn commas_spaces_and_empty_keys_match_the_sync_pattern() {
        let order = "11111111-1111-4111-8111-111111111111";
        let items = "22222222-2222-4222-8222-222222222222,33333333-3333-4333-8333-333333333333";
        let sanitized = sanitize_idempotency_key(&format!("open_order-{order}-{items}"));
        assert!(allowed(&sanitized), "{sanitized}");
        assert!(!sanitized.contains(','));
        assert!(allowed(&sanitize_idempotency_key("")));
        assert!(allowed(&sanitize_idempotency_key("a b")));
        assert!(allowed(&sanitize_idempotency_key(&"x".repeat(200))));
        assert_eq!(sanitize_idempotency_key("sale-stuck"), "sale-stuck");
        assert_eq!(sanitize_idempotency_key("sale-1"), "sale-1");
    }
}

#[cfg(test)]
mod product_load_tests {
    use super::{read_product, Db, ProductRow, PRODUCT_COLUMNS};

    fn sample(id: &str, sku: &str, barcode: &str, name: &str) -> ProductRow {
        serde_json::from_value(serde_json::json!({
            "id": id,
            "store_id": "branch-a",
            "sku": sku,
            "barcode": barcode,
            "name": name,
            "category": "Karahi",
            "price_cents": 1200,
            "currency": "AED",
            "is_serialized": false,
            "stock_quantity": 0,
            "is_active": true
        }))
        .expect("product")
    }

    #[test]
    fn a_null_column_still_loads_the_dish() {
        let conn = rusqlite::Connection::open_in_memory().expect("memory");
        let columns = PRODUCT_COLUMNS
            .split(',')
            .map(str::trim)
            .collect::<Vec<_>>()
            .join(" TEXT, ");
        conn.execute_batch(&format!("CREATE TABLE products ({columns} TEXT)"))
            .expect("table");
        conn.execute(
            "INSERT INTO products (id, name) VALUES ('dish-1', 'Chicken Karahi')",
            [],
        )
        .expect("insert");
        let mut statement = conn
            .prepare(&format!("SELECT {PRODUCT_COLUMNS} FROM products"))
            .expect("select");
        let row = statement.query_row([], read_product).expect("read");
        assert_eq!(row.name, "Chicken Karahi");
        assert_eq!(row.id, "dish-1");
        assert!(row.is_active);
        assert_eq!(row.price_cents, 0);
        assert_eq!(row.sellable_units, vec!["PIECE".to_string()]);
    }

    #[test]
    fn a_shared_barcode_does_not_drop_the_rest_of_the_menu() {
        let path = std::env::temp_dir().join(format!(
            "axiz-products-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.replace_products(&[
            sample("dish-1", "CHK-KAR", "200", "Chicken Karahi"),
            sample("dish-2", "CHK-HAN", "200", "Chicken White handi"),
        ])
        .expect("replace");
        let names = db
            .list_products()
            .expect("list")
            .into_iter()
            .map(|row| row.name)
            .collect::<Vec<_>>();
        assert_eq!(
            names,
            vec![
                "Chicken Karahi".to_string(),
                "Chicken White handi".to_string()
            ]
        );
        let _ = std::fs::remove_file(&path);
    }
}

#[cfg(test)]
mod preference_tests {
    use super::Db;

    #[test]
    fn cashiers_and_tenants_keep_separate_catalogue_views() {
        let path =
            std::env::temp_dir().join(format!("axiz-pref-{}-{}.db", std::process::id(), line!()));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        assert!(db
            .read_catalogue_preference("tenant-a", "user-a")
            .unwrap()
            .is_none());
        db.write_catalogue_preference(
            "tenant-a",
            "user-a",
            "grid",
            "2026-11-19T10:00:00Z",
            1,
            false,
        )
        .unwrap();
        db.write_catalogue_preference(
            "tenant-a",
            "user-b",
            "list",
            "2026-11-19T10:05:00Z",
            2,
            true,
        )
        .unwrap();
        db.write_catalogue_preference(
            "tenant-b",
            "user-a",
            "compact",
            "2026-11-19T10:06:00Z",
            1,
            false,
        )
        .unwrap();
        let cashier_a = db
            .read_catalogue_preference("tenant-a", "user-a")
            .unwrap()
            .unwrap();
        let cashier_b = db
            .read_catalogue_preference("tenant-a", "user-b")
            .unwrap()
            .unwrap();
        let other_tenant = db
            .read_catalogue_preference("tenant-b", "user-a")
            .unwrap()
            .unwrap();
        assert_eq!(cashier_a.value, "grid");
        assert!(!cashier_a.dirty);
        assert_eq!(cashier_b.value, "list");
        assert!(cashier_b.dirty);
        assert_eq!(other_tenant.value, "compact");
        assert!(db
            .write_catalogue_preference(
                "tenant-a",
                "user-a",
                "tiles",
                "2026-11-19T10:07:00Z",
                3,
                true
            )
            .is_err());
        assert!(db
            .write_catalogue_preference("", "user-a", "grid", "2026-11-19T10:07:00Z", 1, false)
            .is_err());
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn pending_records_keep_their_original_register_and_payload() {
        let path = std::env::temp_dir().join(format!(
            "axiz-pending-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.enqueue(
            "batch-sale",
            &[super::QueuedEvent {
                id: "sale-row".into(),
                idempotency_key: "sale-1".into(),
                entity_type: "sale".into(),
                operation: "create".into(),
                payload: serde_json::json!({"invoice_number": "INV-9", "register_id": "old-till"}),
                occurred_at: "2026-11-27T00:00:00Z".into(),
            }],
        )
        .unwrap();
        db.enqueue(
            "batch-cash",
            &[super::QueuedEvent {
                id: "cash-row".into(),
                idempotency_key: "cash-1".into(),
                entity_type: "cash_movement".into(),
                operation: "create".into(),
                payload: serde_json::json!({"amount": "12.00"}),
                occurred_at: "2026-11-27T00:01:00Z".into(),
            }],
        )
        .unwrap();
        assert_eq!(db.pending_breakdown().unwrap(), (1, 0, 1));
        db.preserve_pending_identity("old-till").unwrap();
        assert_eq!(db.preserved_device_id("batch-sale").unwrap(), "old-till");
        assert_eq!(db.preserved_device_id("batch-cash").unwrap(), "old-till");
        let exported = db.pending_export_rows().unwrap();
        assert_eq!(exported.len(), 2);
        assert!(exported[0].3.contains("INV-9"));
        assert_eq!(db.pending_count().unwrap(), 2);
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn a_recent_failure_waits_and_does_not_hide_the_next_batch() {
        let path = std::env::temp_dir().join(format!(
            "axiz-backoff-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        for (batch, key) in [("batch-stuck", "sale-stuck"), ("batch-next", "sale-next")] {
            db.enqueue(
                batch,
                &[super::QueuedEvent {
                    id: key.into(),
                    idempotency_key: key.into(),
                    entity_type: "sale".into(),
                    operation: "create".into(),
                    payload: serde_json::json!({"invoice_number": key}),
                    occurred_at: "2026-12-26T00:00:00Z".into(),
                }],
            )
            .unwrap();
        }
        db.record_failure("batch-stuck", "The server failed. Reference: sync-test.")
            .unwrap();
        let next = db.next_pending_except(&[]).unwrap().expect("later batch");
        assert_eq!(next.0, "batch-next");
        assert!(db.next_pending_except_force(&[], true).unwrap().is_some());
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn eight_transient_failures_stop_auto_retry_and_keep_the_local_row() {
        let path = std::env::temp_dir().join(format!(
            "axiz-attention-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.enqueue(
            "batch-500",
            &[super::QueuedEvent {
                id: "sale-500".into(),
                idempotency_key: "sale-500".into(),
                entity_type: "sale".into(),
                operation: "create".into(),
                payload: serde_json::json!({"invoice_number": "INV-500"}),
                occurred_at: "2026-12-26T00:00:00Z".into(),
            }],
        )
        .unwrap();
        for _ in 0..7 {
            db.record_failure("batch-500", "The server failed. Reference: sync-500.")
                .unwrap();
        }
        let status: String = db
            .read(|conn| {
                conn.query_row(
                    "SELECT status FROM sync_queue WHERE batch_id = 'batch-500'",
                    [],
                    |row| row.get(0),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(status, "pending");
        db.record_failure("batch-500", "The server failed. Reference: sync-500.")
            .unwrap();
        let (status, payload): (String, String) = db
            .read(|conn| {
                conn.query_row(
                    "SELECT status, payload FROM sync_queue WHERE batch_id = 'batch-500'",
                    [],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .map_err(|err| err.to_string())
            })
            .unwrap();
        assert_eq!(status, "needs_attention");
        assert!(payload.contains("INV-500"));
        assert!(db.next_pending_except_force(&[], true).unwrap().is_none());
        let _ = std::fs::remove_file(&path);
    }
}

#[cfg(test)]
mod register_session_tests {
    use super::Db;
    use crate::auth::CashierProfile;

    fn cashier() -> CashierProfile {
        CashierProfile {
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
        }
    }

    #[test]
    fn saved_session_restores_the_access_token_and_lock_clears_it() {
        let path = std::env::temp_dir().join(format!(
            "axiz-session-{}-{}.db",
            std::process::id(),
            line!()
        ));
        let _ = std::fs::remove_file(&path);
        let db = Db::open(&path).expect("database");
        db.save_register_session(&cashier(), "online", 1_700_000_000, Some("tok-live"))
            .expect("save");
        let loaded = db.load_register_session().expect("load").expect("row");
        assert_eq!(loaded.1, "online");
        assert_eq!(loaded.3.as_deref(), Some("tok-live"));
        db.save_register_session(&cashier(), "online", 1_700_000_000, None)
            .expect("keep token");
        let kept = db.load_register_session().expect("load").expect("row");
        assert_eq!(kept.3.as_deref(), Some("tok-live"));
        db.clear_register_session().expect("lock");
        assert!(db.load_register_session().expect("cleared").is_none());
        let _ = std::fs::remove_file(&path);
    }
}
