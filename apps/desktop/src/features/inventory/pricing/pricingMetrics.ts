import { activePriceOptions, type MenuPriceOption } from "@ai-pos/shared-types";
import type { PriceChangeRow, PricingDisplayRow } from "../api";

export interface PricingMetrics {
  pricedItems: number;
  withPortions: number;
  increases30d: number | null;
  decreases30d: number | null;
}

/** KPIs from full loaded datasets — never from the visible table page alone. */
export function pricingMetrics(
  rows: readonly PricingDisplayRow[],
  changes: readonly PriceChangeRow[] | null,
): PricingMetrics {
  const list = Array.isArray(rows) ? rows : [];
  let pricedItems = 0;
  let withPortions = 0;
  for (const row of list) {
    if (row.retail_price_cents > 0) pricedItems += 1;
    if (activePriceOptions(row.price_options as MenuPriceOption[] | undefined).length >= 2) withPortions += 1;
  }

  if (changes === null) {
    return { pricedItems, withPortions, increases30d: null, decreases30d: null };
  }

  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  let increases30d = 0;
  let decreases30d = 0;
  for (const change of changes) {
    if (change.status !== "APPLIED" && !change.applied_at) continue;
    const when = Date.parse(change.applied_at ?? change.run_at);
    if (!Number.isFinite(when) || when < cutoff) continue;
    for (const line of change.lines) {
      const previous = line.previous_retail_cents ?? line.current_retail_cents;
      const next = line.retail_price_cents;
      if (next == null || previous == null) continue;
      if (next > previous) increases30d += 1;
      else if (next < previous) decreases30d += 1;
    }
  }

  return { pricedItems, withPortions, increases30d, decreases30d };
}

/** Margin % = (price − cost) / price. Null when cost is missing or price is zero. */
export function marginPercent(priceCents: number, costCents: number | null | undefined): number | null {
  if (costCents == null || !Number.isFinite(costCents) || priceCents <= 0) return null;
  return Math.round(((priceCents - costCents) / priceCents) * 1000) / 10;
}

export function portionCount(row: PricingDisplayRow): number {
  const active = activePriceOptions(row.price_options as MenuPriceOption[] | undefined);
  return active.length >= 2 ? active.length : 1;
}

export type PricingActivityFilter = "all" | "active" | "inactive";
export type PricingPortionFilter = "all" | "single" | "portions";

export interface PricingFilters {
  category: string;
  activity: PricingActivityFilter;
  portion: PricingPortionFilter;
  brand: string;
}

export const EMPTY_PRICING_FILTERS: PricingFilters = {
  category: "",
  activity: "all",
  portion: "all",
  brand: "",
};

export function filterPricingRows(rows: readonly PricingDisplayRow[], filters: PricingFilters): PricingDisplayRow[] {
  return rows.filter((row) => {
    if (filters.category && (row.category ?? "") !== filters.category) return false;
    if (filters.brand && (row.brand ?? "") !== filters.brand) return false;
    if (filters.activity === "active" && row.is_active === false) return false;
    if (filters.activity === "inactive" && row.is_active !== false) return false;
    const portions = portionCount(row) >= 2;
    if (filters.portion === "portions" && !portions) return false;
    if (filters.portion === "single" && portions) return false;
    return true;
  });
}

export function categoryTone(category: string | null | undefined): string {
  const name = (category ?? "").trim().toLowerCase();
  if (!name) return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200";
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const tones = [
    "bg-orange-50 text-orange-800 dark:bg-orange-500/15 dark:text-orange-200",
    "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200",
    "bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
    "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200",
    "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
    "bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200",
  ];
  return tones[hash % tones.length] ?? tones[0]!;
}
