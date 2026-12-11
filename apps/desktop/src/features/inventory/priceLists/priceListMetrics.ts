import { PRICE_LIST_SCOPE_LABELS, type PriceListScope } from "@ai-pos/shared-types";
import type { PriceListRow, PriceListStatus } from "../api";

export interface PriceListMetrics {
  total: number;
  active: number;
  scheduled: number;
  inactive: number;
}

export type PriceListScopeFilter = "all" | PriceListScope;
export type PriceListStatusFilter = "all" | PriceListStatus | "inactive";

export interface PriceListFilters {
  scope: PriceListScopeFilter;
  status: PriceListStatusFilter;
  storeId: string;
  groupId: string;
  validFrom: string;
  validTo: string;
}

export const EMPTY_PRICE_LIST_FILTERS: PriceListFilters = {
  scope: "all",
  status: "all",
  storeId: "",
  groupId: "",
  validFrom: "",
  validTo: "",
};

/** KPIs from the full list payload — never from the visible table page alone. */
export function priceListMetrics(rows: readonly PriceListRow[]): PriceListMetrics {
  let active = 0;
  let scheduled = 0;
  let inactive = 0;
  for (const row of rows) {
    const status = normalizeStatus(row);
    if (status === "active") active += 1;
    else if (status === "scheduled") scheduled += 1;
    else inactive += 1;
  }
  return { total: rows.length, active, scheduled, inactive };
}

export function normalizeStatus(row: PriceListRow): PriceListStatus {
  const raw = (row.status ?? (row.is_active ? "active" : "off")).toLowerCase();
  if (raw === "active" || raw === "scheduled" || raw === "expired" || raw === "off") return raw;
  return row.is_active ? "active" : "off";
}

export function scopeLabel(scope: string | undefined | null): string {
  if (!scope) return "—";
  if (scope in PRICE_LIST_SCOPE_LABELS) return PRICE_LIST_SCOPE_LABELS[scope as PriceListScope];
  return scope;
}

export function eligibilityLabel(row: PriceListRow): string {
  if (row.scope === "global") return "All customers";
  return row.scope_name?.trim() || scopeLabel(row.scope);
}

function dateOnly(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 10);
}

export function formatValidity(row: PriceListRow, formatDate: (iso: string) => string): string {
  const from = dateOnly(row.valid_from);
  const to = dateOnly(row.valid_to);
  if (!from && !to) return "Always";
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from) return `From ${formatDate(from)}`;
  return `Until ${formatDate(to)}`;
}

export function filterPriceLists(
  rows: readonly PriceListRow[],
  query: string,
  filters: PriceListFilters,
): PriceListRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (q) {
      const hay = `${row.name} ${row.scope_name ?? ""} ${row.scope}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filters.scope !== "all" && row.scope !== filters.scope) return false;
    if (filters.status !== "all") {
      const status = normalizeStatus(row);
      if (filters.status === "inactive") {
        if (status !== "off" && status !== "expired") return false;
      } else if (status !== filters.status) {
        return false;
      }
    }
    if (filters.storeId && !(row.scope === "store" && row.scope_id === filters.storeId)) return false;
    if (filters.groupId && !(row.scope === "group" && row.scope_id === filters.groupId)) return false;
    if (filters.validFrom) {
      const to = dateOnly(row.valid_to);
      if (to && to < filters.validFrom) return false;
    }
    if (filters.validTo) {
      const from = dateOnly(row.valid_from);
      if (from && from > filters.validTo) return false;
    }
    return true;
  });
}

/** Effective list price in cents for preview (fixed or % off retail). */
export function effectiveListPriceCents(
  retailCents: number,
  priceCents: number | null,
  discountBps: number | null,
): number | null {
  if (priceCents != null) return priceCents;
  if (discountBps != null) return Math.max(0, Math.round(retailCents * (1 - discountBps / 10_000)));
  return null;
}
