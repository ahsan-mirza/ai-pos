import {
  MovementType,
  adjustmentReasonLabels,
  isBusinessProfile,
  type AdjustmentReason,
} from "@ai-pos/shared-types";
import type { MovementRow } from "../api";

export type AdjustmentDirectionFilter = "all" | "increase" | "decrease";
export type AdjustmentReasonFilter = "all" | AdjustmentReason;

export interface AdjustmentFilters {
  direction: AdjustmentDirectionFilter;
  reason: AdjustmentReasonFilter;
}

export const EMPTY_ADJUSTMENT_FILTERS: AdjustmentFilters = {
  direction: "all",
  reason: "all",
};

/** Manual adjustments write AUDIT_ADJUSTMENT or DAMAGE_SHRINKAGE ledger rows. */
export const MANUAL_ADJUSTMENT_TYPES = new Set<string>([
  MovementType.AuditAdjustment,
  MovementType.DamageShrinkage,
]);

export function isManualAdjustmentMovement(row: Pick<MovementRow, "movement_type" | "reference_type">): boolean {
  return MANUAL_ADJUSTMENT_TYPES.has(row.movement_type) && row.reference_type === "manual_adjustment";
}

export function adjustmentsApplicable(profile: string): boolean {
  if (!isBusinessProfile(profile)) return false;
  return profile !== "pharmacy";
}

export function adjustmentsForActiveProfile(
  rows: readonly MovementRow[],
  profile: string,
  available: boolean,
): MovementRow[] {
  if (!available || !adjustmentsApplicable(profile)) return [];
  return rows.filter(isManualAdjustmentMovement);
}

export function filterAdjustments(
  rows: readonly MovementRow[],
  query: string,
  filters: AdjustmentFilters,
): MovementRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.direction === "increase" && row.quantity <= 0) return false;
    if (filters.direction === "decrease" && row.quantity >= 0) return false;
    if (filters.reason !== "all" && row.reason_code !== filters.reason) return false;
    if (!needle) return true;
    const reason = reasonLabel(row.reason_code);
    const ref = row.reference_id ?? "";
    return `${row.product_name} ${row.sku} ${row.note} ${reason} ${ref} ${row.user_name ?? ""}`
      .toLowerCase()
      .includes(needle);
  });
}

export function adjustmentDirection(quantity: number): "increase" | "decrease" {
  return quantity >= 0 ? "increase" : "decrease";
}

export function reasonLabel(code: string | null | undefined): string {
  if (!code) return "—";
  return adjustmentReasonLabels[code as AdjustmentReason] ?? code;
}

export function shortReference(id: string | null | undefined): string {
  if (!id) return "—";
  const compact = id.replace(/-/g, "");
  return `ADJ-${compact.slice(0, 8).toUpperCase()}`;
}

export function quantityLabel(quantity: number, soldByWeight?: boolean): string {
  const abs = Math.abs(quantity);
  const sign = quantity > 0 ? "+" : quantity < 0 ? "−" : "";
  const unit = soldByWeight ? "g" : "pcs";
  return `${sign}${abs} ${unit}`;
}

export function adjustmentPageCopy(profile: string, fnb: boolean): {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  itemLabel: string;
} {
  if (fnb || profile === "restaurant" || profile === "cafe" || profile === "quick_service") {
    return {
      title: "Stock Adjustments",
      subtitle: "Record ingredient increases or decreases due to audit, damage, waste or other reasons.",
      searchPlaceholder: "Search by item, note or reference…",
      itemLabel: "Ingredient",
    };
  }
  if (profile === "laundry") {
    return {
      title: "Stock Adjustments",
      subtitle: "Record consumable stock increases or decreases with an authorized reason.",
      searchPlaceholder: "Search by item, note or reference…",
      itemLabel: "Item",
    };
  }
  return {
    title: "Stock Adjustments",
    subtitle: "Record stock increases or decreases due to audit, damage, waste or other reasons.",
    searchPlaceholder: "Search by item, note or reference…",
    itemLabel: "Item",
  };
}

export function sortAdjustmentsNewestFirst(rows: readonly MovementRow[]): MovementRow[] {
  return [...(Array.isArray(rows) ? rows : [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
}
