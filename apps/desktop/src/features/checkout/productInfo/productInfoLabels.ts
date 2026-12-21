import type { BusinessProfile } from "@ai-pos/shared-types";
import type { StockTone } from "../catalogCard";

export const TAX_LABEL: Record<string, string> = {
  STANDARD: "Standard VAT",
  ZERO: "Zero-rated",
  EXEMPT: "Exempt",
};

export const ITEM_LABEL: Record<string, string> = {
  MADE_TO_ORDER: "Made to order",
  RAW_INGREDIENT: "Ingredient",
  PRE_PACKAGED: "Pre-packaged",
};

export const TONE_LABEL: Record<StockTone, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
  untracked: "Not tracked",
};

export const MISSING = {
  configured: "Not configured",
  available: "Not available",
} as const;

/** Profiles that sell made-to-order / menu items. */
export function isMenuProfile(profile: BusinessProfile): boolean {
  return profile === "restaurant" || profile === "cafe" || profile === "quick_service";
}

export function isFashionProfile(profile: BusinessProfile): boolean {
  return profile === "retail_fashion";
}

export function isElectronicsProfile(profile: BusinessProfile): boolean {
  return profile === "electronics_wholesale";
}

export function isGroceryProfile(profile: BusinessProfile): boolean {
  return profile === "grocery";
}

export function isWholesaleProfile(profile: BusinessProfile): boolean {
  return profile === "wholesale_retail";
}

export function isLaundryProfile(profile: BusinessProfile): boolean {
  return profile === "laundry";
}
