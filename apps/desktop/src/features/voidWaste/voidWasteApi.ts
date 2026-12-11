import {
  ADJUSTMENT_NOTE_MIN_LENGTH,
  REMOVE_ONLY_REASONS,
  adjustmentReasonLabels,
  type AdjustmentReason,
  type ManualAdjustment,
} from "@ai-pos/shared-types";
import { inventoryApi, type MovementRow, type ProductRow } from "../inventory/api";
import { RetailRequestError, retailCall } from "../../lib/retailClient";

export interface CancellationRow {
  order_id: string;
  number: string;
  order_type: string;
  full: boolean;
  reason_label: string;
  initiator: string;
  note: string;
  cancelled_value_cents: number;
  employee_name: string | null;
  employee_role: string | null;
  cancelled_at?: string | null;
  created_at?: string;
}

export interface CancellationReport {
  created_orders: number;
  fully_cancelled: number;
  partially_cancelled: number;
  full_cancellation_rate: number;
  partial_cancellation_rate: number;
  cancelled_value_cents: number;
  customer_requested: number;
  employee_initiated: number;
  average_hours_to_cancel: number | null;
  reasons: { code: string; label: string; count: number }[];
  total: number;
  rows: CancellationRow[];
}

export type WasteReasonCode = Exclude<AdjustmentReason, "STOLEN_SHRINKAGE" | "PHYSICAL_COUNT_AUDIT" | "SUPPLIER_SAMPLE_IN" | "INCORRECT_ENTRY_CORRECTION" | "INTERNAL_DEMO_USE" | "OTHER">;

export const WASTE_REASON_CODES: readonly WasteReasonCode[] = REMOVE_ONLY_REASONS.filter(
  (code): code is WasteReasonCode => code !== "STOLEN_SHRINKAGE",
);

export function wasteReasonLabel(code: string): string {
  return adjustmentReasonLabels[code as AdjustmentReason] ?? code;
}

export function isWasteMovement(row: MovementRow): boolean {
  const reason = row.reason_code ?? "";
  return (WASTE_REASON_CODES as readonly string[]).includes(reason) || (row.quantity < 0 && reason === "OTHER");
}

export function isoDate(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function voidWasteError(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError && caught.offline) {
    return "Void & waste needs a live connection.";
  }
  return caught instanceof Error ? caught.message : fallback;
}

export async function loadCancellations(params: {
  from: string;
  to: string;
  storeId: string | null;
}): Promise<CancellationReport> {
  const query = new URLSearchParams({ from: params.from, to: params.to, limit: "50" });
  if (params.storeId) query.set("store_id", params.storeId);
  return retailCall<CancellationReport>("GET", `/api/v1/reports/cancellations?${query}`);
}

export async function loadWasteMovements(storeId: string | null): Promise<MovementRow[]> {
  const rows = await inventoryApi.movements({
    store_id: storeId,
    limit: 100,
  });
  return rows.filter(isWasteMovement).slice(0, 40);
}

export async function searchWasteProducts(q: string, storeId: string | null): Promise<ProductRow[]> {
  if (q.trim().length < 1) return [];
  const hits = await inventoryApi.searchProducts(q.trim(), storeId);
  return hits.map((hit) => hit.product).filter((product) => product.is_active !== false).slice(0, 20);
}

export function validateWasteDraft(input: {
  productId: string;
  quantity: string;
  reason: AdjustmentReason;
  note: string;
}): string | null {
  if (!input.productId) return "Choose a product or ingredient.";
  if (!/^\d+(\.\d{1,3})?$/.test(input.quantity.trim()) || Number(input.quantity) <= 0) {
    return "Enter a quantity greater than zero.";
  }
  if (!(WASTE_REASON_CODES as readonly string[]).includes(input.reason)) return "Choose a waste reason.";
  if (input.note.trim().length < ADJUSTMENT_NOTE_MIN_LENGTH) {
    return `Note needs at least ${ADJUSTMENT_NOTE_MIN_LENGTH} characters for the audit trail.`;
  }
  return null;
}

export async function recordIngredientWaste(input: {
  productId: string;
  storeId: string;
  quantity: number;
  reason: AdjustmentReason;
  note: string;
}): Promise<void> {
  const body: ManualAdjustment = {
    adjustment_id: crypto.randomUUID(),
    product_id: input.productId,
    store_id: input.storeId,
    mode: "remove",
    quantity: input.quantity,
    reason_code: input.reason,
    note: input.note.trim(),
  };
  await inventoryApi.adjust(body);
}
