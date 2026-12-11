import {
  isBusinessProfile,
  type ReplenishmentSuggestion,
} from "@ai-pos/shared-types";

export type ReplenishmentStatusFilter = "all" | "PENDING" | "ACCEPTED" | "DISMISSED";
export type ReplenishmentSourceFilter = "all" | "PURCHASE" | "TRANSFER";

export interface ReplenishmentFilters {
  status: ReplenishmentStatusFilter;
  source: ReplenishmentSourceFilter;
}

export const EMPTY_REPLENISHMENT_FILTERS: ReplenishmentFilters = {
  status: "all",
  source: "all",
};

/** Pharmacy omits Replenishment in navigation; unknown profiles fail closed. */
export function replenishmentApplicable(profile: string): boolean {
  if (!isBusinessProfile(profile)) return false;
  return profile !== "pharmacy";
}

export function replenishmentForActiveProfile(
  rows: readonly ReplenishmentSuggestion[],
  profile: string,
  available: boolean,
): ReplenishmentSuggestion[] {
  if (!available || !replenishmentApplicable(profile)) return [];
  return [...rows];
}

export function filterSuggestions(
  rows: readonly ReplenishmentSuggestion[],
  query: string,
  filters: ReplenishmentFilters,
): ReplenishmentSuggestion[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.status !== "all" && row.status !== filters.status) return false;
    if (filters.source !== "all" && row.source !== filters.source) return false;
    if (!needle) return true;
    return `${row.product_name} ${row.sku} ${row.supplier_name ?? ""} ${row.from_store_code ?? ""}`
      .toLowerCase()
      .includes(needle);
  });
}

export function suggestionStatusLabel(row: ReplenishmentSuggestion): string {
  if (row.status === "ACCEPTED") return "Accepted";
  if (row.status === "DISMISSED") return "Dismissed";
  if (row.on_hand <= 0) return "Low stock";
  return "Suggested";
}

export function suggestionStatusTone(row: ReplenishmentSuggestion): "blue" | "amber" | "green" | "zinc" {
  if (row.status === "ACCEPTED") return "green";
  if (row.status === "DISMISSED") return "zinc";
  if (row.on_hand <= 0) return "amber";
  return "blue";
}

/** Need including forecast + safety (backend fields) — not an invented reorder level. */
export function needQuantity(row: ReplenishmentSuggestion): number {
  return Math.max(0, Math.ceil(row.forecast_units + row.safety_stock));
}

export function sourceLabel(row: ReplenishmentSuggestion): string {
  if (row.source === "TRANSFER") return `Transfer from ${row.from_store_code ?? "branch"}`;
  return row.supplier_name?.trim() || "Supplier TBD";
}

export function replenishmentPageCopy(profile: string, fnb: boolean): {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  itemLabel: string;
} {
  if (fnb || profile === "restaurant" || profile === "cafe" || profile === "quick_service") {
    return {
      title: "Replenishment",
      subtitle: "View and manage ingredient replenishment suggestions based on sales and stock levels.",
      searchPlaceholder: "Search ingredients or SKUs…",
      itemLabel: "Ingredient",
    };
  }
  return {
    title: "Replenishment",
    subtitle: "View and manage stock replenishment suggestions based on sales and stock levels.",
    searchPlaceholder: "Search products or items…",
    itemLabel: "Product",
  };
}

export function selectedPurchaseValueCents(
  rows: readonly ReplenishmentSuggestion[],
  selected: ReadonlySet<string>,
  quantities: Record<string, string>,
): number {
  return rows
    .filter((row) => selected.has(row.id) && row.source === "PURCHASE" && row.status === "PENDING")
    .reduce((sum, row) => sum + (Number(quantities[row.id]) || 0) * row.unit_cost_cents, 0);
}
