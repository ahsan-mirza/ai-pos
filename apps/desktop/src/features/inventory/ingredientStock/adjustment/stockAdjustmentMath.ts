import type { AdjustmentMode, StockRow } from "@ai-pos/shared-types";

export function stockUnit(row: Pick<StockRow, "sold_by_weight"> | null | undefined): string {
  if (row?.sold_by_weight) return "g";
  return "u";
}

export function formatStockQty(value: number, unit: string): string {
  if (unit === "g") {
    return `${value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 })} ${unit}`;
  }
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 3 })} ${unit}`;
}

export function parseQuantity(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,3})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

export function projectedStock(
  onHand: number,
  mode: Extract<AdjustmentMode, "add" | "remove">,
  quantity: number,
): { change: number; after: number } {
  const change = mode === "add" ? quantity : -quantity;
  return { change, after: onHand + change };
}

export function removableUnits(row: Pick<StockRow, "quantity_on_hand" | "quantity_reserved">): number {
  return Math.max(0, row.quantity_on_hand - row.quantity_reserved);
}
