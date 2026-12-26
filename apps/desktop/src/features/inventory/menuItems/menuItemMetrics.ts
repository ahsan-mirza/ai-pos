import { activePriceOptions, type MenuPriceOption } from "@ai-pos/shared-types";
import type { ProductRow } from "../api";

export interface MenuItemMetrics {
  total: number;
  active: number;
  inactive: number;
  withRecipe: number;
  withPortions: number;
}

/** Counts derived only from loaded catalogue rows — never invented. */
export function menuItemMetrics(rows: readonly ProductRow[]): MenuItemMetrics {
  const list = Array.isArray(rows) ? rows : [];
  let active = 0;
  let inactive = 0;
  let withRecipe = 0;
  let withPortions = 0;
  for (const row of list) {
    if (row.is_active === false) inactive += 1;
    else active += 1;
    if (row.has_recipe === true) withRecipe += 1;
    if (activePriceOptions(row.price_options as MenuPriceOption[] | undefined).length >= 2) withPortions += 1;
  }
  return { total: list.length, active, inactive, withRecipe, withPortions };
}

export function portionCount(row: ProductRow): number {
  const active = activePriceOptions(row.price_options as MenuPriceOption[] | undefined);
  return active.length >= 2 ? active.length : 1;
}

export type MenuItemActivityFilter = "all" | "active" | "inactive";
export type MenuItemRecipeFilter = "all" | "with" | "without";
export type MenuItemPortionFilter = "all" | "single" | "portions";
export type MenuItemAvailabilityFilter = "all" | "available" | "unavailable";

export interface MenuItemFilters {
  category: string;
  activity: MenuItemActivityFilter;
  recipe: MenuItemRecipeFilter;
  portion: MenuItemPortionFilter;
  availability: MenuItemAvailabilityFilter;
}

export const EMPTY_MENU_ITEM_FILTERS: MenuItemFilters = {
  category: "",
  activity: "all",
  recipe: "all",
  portion: "all",
  availability: "all",
};

export function filterMenuItems(rows: readonly ProductRow[], filters: MenuItemFilters): ProductRow[] {
  const list = Array.isArray(rows) ? rows : [];
  return list.filter((row) => {
    if (filters.category && (row.category ?? "") !== filters.category) return false;
    if (filters.activity === "active" && row.is_active === false) return false;
    if (filters.activity === "inactive" && row.is_active !== false) return false;
    if (filters.recipe === "with" && row.has_recipe !== true) return false;
    if (filters.recipe === "without" && row.has_recipe === true) return false;
    const portions = portionCount(row) >= 2;
    if (filters.portion === "portions" && !portions) return false;
    if (filters.portion === "single" && portions) return false;
    // Availability uses the same canonical is_active flag as Status (sellable on the register).
    if (filters.availability === "available" && row.is_active === false) return false;
    if (filters.availability === "unavailable" && row.is_active !== false) return false;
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
