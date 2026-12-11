import { isBusinessProfile, type BusinessProfile } from "@ai-pos/shared-types";
import type { CategoryRow } from "../api";

export type CategoryActivityFilter = "all" | "active" | "inactive";
export type CategoryItemsFilter = "all" | "with" | "empty";

export interface CategoryFilters {
  activity: CategoryActivityFilter;
  items: CategoryItemsFilter;
}

export const EMPTY_CATEGORY_FILTERS: CategoryFilters = {
  activity: "all",
  items: "all",
};

/** Fail closed when the tenant profile is not verified or not a known business type. */
export function categoriesForActiveProfile(
  rows: readonly CategoryRow[],
  profile: string,
  available: boolean,
): CategoryRow[] {
  if (!available || !isBusinessProfile(profile)) return [];
  return [...rows];
}

export function filterCategories(
  rows: readonly CategoryRow[],
  query: string,
  filters: CategoryFilters,
): CategoryRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.activity === "active" && row.is_active === false) return false;
    if (filters.activity === "inactive" && row.is_active !== false) return false;
    if (filters.items === "with" && (row.product_count ?? 0) <= 0) return false;
    if (filters.items === "empty" && (row.product_count ?? 0) > 0) return false;
    if (!needle) return true;
    const haystack = [row.name, row.code, row.description, ...(row.sub_categories ?? []).map((sub) => sub.name)]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function categoryPageCopy(profile: string, fnb: boolean): { title: string; subtitle: string; itemLabel: string } {
  if (fnb) {
    return {
      title: "Categories",
      subtitle: "Organize your menu items into categories for easier management and faster sales.",
      itemLabel: "Menu Items",
    };
  }
  if (profile === "pharmacy") {
    return {
      title: "Medicine categories",
      subtitle: "Organize medicine and pharmacy catalogue groups for this business.",
      itemLabel: "Products",
    };
  }
  return {
    title: "Categories",
    subtitle: "Organize your products into categories for easier management and faster sales.",
    itemLabel: "Products",
  };
}

export function destinationCategories(categories: readonly CategoryRow[], sourceId: string): CategoryRow[] {
  return categories.filter((item) => item.id !== sourceId && item.is_active !== false);
}

export type { BusinessProfile };
