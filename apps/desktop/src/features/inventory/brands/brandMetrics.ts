import { isBusinessProfile } from "@ai-pos/shared-types";
import type { BrandRow } from "../api";

/** Profiles where product models (Apple → iPhone) are a first-class catalogue concept. */
export const BRAND_MODEL_PROFILES = ["electronics_wholesale", "retail_fashion"] as const;

export type BrandItemsFilter = "all" | "with" | "empty";

export interface BrandFilters {
  items: BrandItemsFilter;
}

export const EMPTY_BRAND_FILTERS: BrandFilters = {
  items: "all",
};

/** Brands tab is omitted for pharmacy in navigation; other profiles that list it are applicable. */
export function brandsApplicable(profile: string): boolean {
  if (!isBusinessProfile(profile)) return false;
  if (profile === "pharmacy") return false;
  return true;
}

/** Fail closed when the tenant profile is not verified or brands are not applicable. */
export function brandsForActiveProfile(
  rows: readonly BrandRow[],
  profile: string,
  available: boolean,
): BrandRow[] {
  if (!available || !brandsApplicable(profile)) return [];
  return [...rows];
}

export function showsBrandModels(profile: string): boolean {
  return (BRAND_MODEL_PROFILES as readonly string[]).includes(profile);
}

export function filterBrands(rows: readonly BrandRow[], query: string, filters: BrandFilters): BrandRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    const items = (row.product_count ?? 0) + (row.model_count ?? 0);
    if (filters.items === "with" && items <= 0) return false;
    if (filters.items === "empty" && items > 0) return false;
    if (!needle) return true;
    const haystack = [row.name, row.code, row.description].join(" ").toLowerCase();
    return haystack.includes(needle);
  });
}

export function brandPageCopy(profile: string, fnb: boolean): {
  title: string;
  subtitle: string;
  itemLabel: string;
  searchPlaceholder: string;
} {
  if (fnb) {
    return {
      title: "Brands",
      subtitle: "Manage brands for packaged products and ingredients used by this menu catalogue.",
      itemLabel: "Items",
      searchPlaceholder: "Search brands by name or code...",
    };
  }
  if (profile === "retail_fashion") {
    return {
      title: "Brands",
      subtitle: "Manage fashion labels and designers for easier organization and reporting.",
      itemLabel: "Items",
      searchPlaceholder: "Search brands by name or code...",
    };
  }
  if (profile === "electronics_wholesale") {
    return {
      title: "Brands",
      subtitle: "Manage manufacturers and brands for models and products in this catalogue.",
      itemLabel: "Items",
      searchPlaceholder: "Search brands by name or code...",
    };
  }
  if (profile === "laundry") {
    return {
      title: "Brands",
      subtitle: "Manage supported product brands linked to laundry services and supplies.",
      itemLabel: "Items",
      searchPlaceholder: "Search brands by name or code...",
    };
  }
  return {
    title: "Brands",
    subtitle: "Manage product brands for easier organization and reporting.",
    itemLabel: "Items",
    searchPlaceholder: "Search brands by name or code...",
  };
}

export function brandInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]!.slice(0, 1)}${parts[1]!.slice(0, 1)}`.toUpperCase();
}

export function brandDependencyCount(brand: BrandRow): number {
  return (brand.product_count ?? 0) + (brand.model_count ?? 0);
}
