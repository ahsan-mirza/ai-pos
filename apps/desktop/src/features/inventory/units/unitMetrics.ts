import { isBusinessProfile } from "@ai-pos/shared-types";
import type { UnitRow } from "../api";

export type UnitActivityFilter = "all" | "active" | "inactive" | "system";
export type UnitUsageFilter = "all" | "with" | "empty";

export interface UnitFilters {
  activity: UnitActivityFilter;
  usage: UnitUsageFilter;
}

export const EMPTY_UNIT_FILTERS: UnitFilters = {
  activity: "all",
  usage: "all",
};

/** Pharmacy omits Units in navigation; unknown profiles fail closed. */
export function unitsApplicable(profile: string): boolean {
  if (!isBusinessProfile(profile)) return false;
  if (profile === "pharmacy") return false;
  return true;
}

export function unitsForActiveProfile(
  rows: readonly UnitRow[],
  profile: string,
  available: boolean,
): UnitRow[] {
  if (!available || !unitsApplicable(profile)) return [];
  return [...rows];
}

export function filterUnits(rows: readonly UnitRow[], query: string, filters: UnitFilters): UnitRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((unit) => {
    if (filters.activity === "system" && !unit.is_system) return false;
    if (filters.activity === "active" && (unit.is_system || !unit.is_active)) return false;
    if (filters.activity === "inactive" && (unit.is_system || unit.is_active)) return false;
    if (filters.usage === "with" && (unit.products ?? 0) <= 0) return false;
    if (filters.usage === "empty" && (unit.products ?? 0) > 0) return false;
    if (!needle) return true;
    const haystack = [unit.name, unit.code, unit.short_name].join(" ").toLowerCase();
    return haystack.includes(needle);
  });
}

export function unitPageCopy(profile: string, fnb: boolean): {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
} {
  if (fnb) {
    return {
      title: "Units",
      subtitle: "Manage sell packs for products and ingredients. Stock counts pieces; a pack is a whole number of pieces.",
      searchPlaceholder: "Search units by name or code...",
    };
  }
  if (profile === "grocery") {
    return {
      title: "Units",
      subtitle: "Manage measurement packs used for products and stock (pieces, boxes, cases).",
      searchPlaceholder: "Search units by name or code...",
    };
  }
  return {
    title: "Units",
    subtitle: "Manage sell packs used for products and stock. Stock always counts pieces.",
    searchPlaceholder: "Search units by name or code...",
  };
}

/** Canonical conversion: packs convert to the base PIECE unit via an integer factor. */
export function unitConversionLabel(unit: UnitRow): string {
  if (unit.factor === 1 || unit.code === "PIECE") return "1 pc (Base)";
  return `${unit.factor} pc`;
}

/** Live preview copy for the modal, e.g. `1 Case = 24 Pieces`. */
export function unitConversionPreview(symbol: string, name: string, factorRaw: string): string | null {
  const factor = Number(factorRaw);
  if (!Number.isInteger(factor) || factor < 1) return null;
  const label = (symbol.trim() || name.trim() || "Unit").slice(0, 24);
  if (factor === 1) return `1 ${label} = 1 Piece (base)`;
  return `1 ${label} = ${factor} Pieces`;
}

/** Mirror server UnitCreate.code normalization / pattern check. */
export function validateUnitCode(raw: string): string | null {
  const code = raw
    .trim()
    .toUpperCase()
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join("_");
  if (code.length < 2 || code.length > 16) return "Code must be 2–16 characters.";
  if (!/^[A-Z][A-Z0-9_]*$/.test(code)) {
    return "Use letters, digits and underscores, starting with a letter (e.g. CASE_24).";
  }
  return null;
}

export function normalizeUnitCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join("_");
}

export function unitSymbolTone(code: string): string {
  const key = code.toUpperCase();
  if (key === "PIECE" || key.startsWith("PCS")) return "bg-orange-50 text-orange-800 dark:bg-orange-500/15 dark:text-orange-200";
  if (key.includes("BOX") || key.includes("CASE") || key.includes("CARTON")) {
    return "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200";
  }
  return "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200";
}

export function validateUnitFactor(raw: string): string | null {
  const factor = Number(raw);
  if (!Number.isInteger(factor) || factor < 2) return "A pack holds at least 2 pieces.";
  if (factor > 100_000) return "Factor cannot exceed 100,000.";
  return null;
}
