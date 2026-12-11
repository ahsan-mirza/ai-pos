/**
 * Create flow posts through `POST /api/v1/inventory/adjust` (move_stock + idempotent adjustment_id).
 * Reuses the stock-panel modal so pharmacy lot rules and validation stay identical.
 */
export { StockAdjustmentModal } from "../ingredientStock/StockAdjustmentModal";
