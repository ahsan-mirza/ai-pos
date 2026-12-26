import type { PriceChange, PriceChangeStatus } from "@ai-pos/shared-types";

export interface PriceChangeMetrics {
  total: number;
  scheduled: number;
  applied: number;
  cancelled: number;
}

/** KPIs from the full loaded list (API returns recent changes), never from the visible page alone. */
export function priceChangeMetrics(rows: readonly PriceChange[]): PriceChangeMetrics {
  const list = Array.isArray(rows) ? rows : [];
  let scheduled = 0;
  let applied = 0;
  let cancelled = 0;
  for (const row of list) {
    if (row.status === "SCHEDULED") scheduled += 1;
    else if (row.status === "APPLIED") applied += 1;
    else if (row.status === "CANCELLED") cancelled += 1;
  }
  return { total: list.length, scheduled, applied, cancelled };
}

export type PriceChangeStatusFilter = "ALL" | PriceChangeStatus;

export interface PriceChangeFilters {
  status: PriceChangeStatusFilter;
  creator: string;
}

export const EMPTY_PRICE_CHANGE_FILTERS: PriceChangeFilters = {
  status: "ALL",
  creator: "",
};

export function filterPriceChanges(
  rows: readonly PriceChange[],
  filters: PriceChangeFilters,
  search: string,
): PriceChange[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.status !== "ALL" && row.status !== filters.status) return false;
    if (filters.creator && (row.created_by_name ?? "") !== filters.creator) return false;
    if (!q) return true;
    const hay = `${row.name} ${row.note} ${row.id} ${row.created_by_name ?? ""} ${row.lines.map((line) => `${line.name} ${line.sku}`).join(" ")}`.toLowerCase();
    return hay.includes(q);
  });
}

export function priceChangeCreators(rows: readonly PriceChange[]): string[] {
  const names = new Set<string>();
  for (const row of rows) {
    if (row.created_by_name?.trim()) names.add(row.created_by_name.trim());
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}
