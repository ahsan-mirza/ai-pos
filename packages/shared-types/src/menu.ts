import type { ComboChoice, ModifierChoice } from "./sale-item.js";

export interface ModifierOption {
  id: string;
  name: string;
  price_delta_cents: number;
  is_default: boolean;
  is_active: boolean;
  position: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  /** min_select >= 1 makes the group required. */
  min_select: number;
  max_select: number;
  position: number;
  is_active: boolean;
  options: ModifierOption[];
  product_ids?: string[];
}

export interface ModifierGroupInput {
  name: string;
  min_select: number;
  max_select: number;
  position?: number;
  is_active?: boolean;
  options: { id?: string; name: string; price_delta_cents: number; is_default?: boolean; is_active?: boolean }[];
}

export interface ComboSlotOption {
  product_id: string;
  name: string;
  category: string;
  price_cents: number;
  surcharge_cents: number;
  is_default: boolean;
  position: number;
}

/** One choice in a meal (Main, Side, Drink); the cashier picks between min_select and max_select options. */
export interface ComboSlot {
  id: string;
  name: string;
  min_select: number;
  max_select: number;
  position: number;
  options: ComboSlotOption[];
}

/** A meal as the admin portal manages it (GET /api/v1/menu/combos). */
export interface Combo {
  product_id: string;
  sku: string;
  name: string;
  category: string;
  category_id: string | null;
  price_cents: number;
  tax_category: string;
  slots: ComboSlot[];
}

export interface ComboInput {
  name: string;
  category_id?: string | null;
  category?: string | null;
  price_cents: number;
  tax_category?: string;
  sku?: string | null;
  slots: {
    name: string;
    min_select: number;
    max_select: number;
    options: { product_id: string; surcharge_cents: number; is_default: boolean }[];
  }[];
}

/** One base price of a menu item. A modifier is a separate add-on, not one of these. */
export interface MenuPriceOption {
  id: string;
  product_id: string;
  name: string;
  price_cents: number;
  sku?: string | null;
  is_active: boolean;
  position: number;
}

/** GET /api/v1/menu/register: active groups and the groups each product offers, in order, plus meal slots. */
export interface RegisterMenu {
  groups: ModifierGroup[];
  products: Record<string, string[]>;
  combos?: Record<string, ComboSlot[]>;
  /** product id -> active priced options. Absent or shorter than two means one base price. */
  price_options?: Record<string, MenuPriceOption[]>;
}

/** Active options in display order. Inactive rows are omitted. */
export function activePriceOptions(options: readonly MenuPriceOption[] | undefined): MenuPriceOption[] {
  const rows = Array.isArray(options) ? options : [];
  return rows.filter((option) => option.is_active).sort((left, right) => left.position - right.position || left.name.localeCompare(right.name));
}

/** Two or more active options require an explicit cashier choice. */
export function requiresPriceOption(options: readonly MenuPriceOption[] | undefined): boolean {
  return activePriceOptions(options).length >= 2;
}

/**
 * The portion id for a line that was charged without one.
 * A zero option price means the item's own price. When the charge is that shelf price and no
 * portion has its own matching price, the first portion is the default.
 */
export function resolvePriceOptionId(
  options: readonly MenuPriceOption[] | undefined,
  shelfCents: number,
  chargedCents: number,
): string | null {
  const active = activePriceOptions(options);
  if (active.length < 2) return null;
  const priceOf = (option: MenuPriceOption) => (option.price_cents > 0 ? option.price_cents : shelfCents);
  const matches = active.filter((option) => priceOf(option) === chargedCents);
  if (matches.length === 1) return matches[0]?.id ?? null;
  if (matches.length === 0 && shelfCents > 0 && chargedCents === shelfCents) return active[0]?.id ?? null;
  return null;
}

/** The lowest active option price, for a "From" label. Null when the item has one base price. */
export function fromPriceCents(options: readonly MenuPriceOption[] | undefined): number | null {
  const active = activePriceOptions(options);
  const first = active[0];
  if (active.length < 2 || first === undefined) return null;
  return active.reduce((lowest, option) => Math.min(lowest, option.price_cents), first.price_cents);
}

/** Why a multi-price item cannot be added yet, or null when the choice is valid. */
export function priceOptionError(options: readonly MenuPriceOption[] | undefined, selectedId: string | null): string | null {
  const active = activePriceOptions(options);
  if (active.length < 2) return null;
  if (!selectedId) return "Choose an option.";
  return active.some((option) => option.id === selectedId) ? null : "Choose an option.";
}

/** One portion row on the product form. An empty list keeps the product's single price. */
export interface PriceDraft {
  id?: string;
  name: string;
  price: string;
  active?: boolean;
}

export interface PriceOptionPayload {
  id?: string;
  name: string;
  price_cents: number;
  is_active: boolean;
  position: number;
}

export interface PortionFieldError {
  key: string;
  message: string;
}

/** Tenant money is stored in cents, so a portion price has at most two decimal places. Zero is allowed. */
export function portionCents(price: string): number | null {
  const trimmed = price.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

/** Field messages for a multiple-portion list. An all-blank list has none: that is the single-price path. */
export function portionIssues(
  rows: readonly PriceDraft[],
  cents: (price: string) => number | null = portionCents,
): PortionFieldError[] {
  const issues: PortionFieldError[] = [];
  const started = rows.flatMap((row, index) => (row.name.trim() !== "" || row.price.trim() !== "" ? [index] : []));
  for (const index of started) {
    const row = rows[index];
    if (row === undefined) continue;
    if (row.name.trim() === "") issues.push({ key: `${index}.name`, message: "Option name is required." });
    if (row.price.trim().startsWith("-")) issues.push({ key: `${index}.price`, message: "Price cannot be negative." });
    else if (cents(row.price) === null) {
      issues.push({ key: `${index}.price`, message: "Enter a price with up to two decimal places." });
    }
  }
  if (started.length === 0) return issues;
  const complete = started.filter((index) => {
    const row = rows[index];
    return row !== undefined && row.name.trim() !== "" && cents(row.price) !== null;
  });
  if (complete.length < 2) {
    issues.push({
      key: "list",
      message: "A menu item with priced options needs at least two named prices. Clear them to keep the single price.",
    });
  }
  if (complete.length >= 2 && !complete.some((index) => rows[index]?.active !== false)) {
    issues.push({ key: "list", message: "At least one priced option must stay active." });
  }
  const seen = new Map<string, number>();
  for (const index of complete) {
    const name = rows[index]?.name.trim() ?? "";
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) issues.push({ key: `${index}.name`, message: "Two priced options on one item cannot share a name." });
    else seen.set(key, index);
  }
  return issues;
}

/** Priced options saved beside the menu item. One filled row is refused. An empty list keeps the single base price. */
export function priceOptionsPayload(
  rows: readonly PriceDraft[],
  cents: (price: string) => number | null,
): { options: PriceOptionPayload[] } | null {
  const filled = rows
    .map((row, index) => ({
      id: row.id,
      name: row.name.trim(),
      price: cents(row.price),
      active: row.active,
      position: index,
    }))
    .filter((row) => row.name !== "" || row.price !== null);
  if (filled.length === 0) return null;
  if (filled.length < 2 || filled.some((row) => row.name === "" || row.price === null)) {
    throw new Error("A menu item with priced options needs at least two named prices. Clear them to keep the single price.");
  }
  if (!filled.some((row) => row.active !== false)) {
    throw new Error("At least one priced option must stay active.");
  }
  const names = new Set<string>();
  for (const row of filled) {
    const key = row.name.toLocaleLowerCase();
    if (names.has(key)) throw new Error("Two priced options on one item cannot share a name.");
    names.add(key);
  }
  return {
    options: filled.map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      name: row.name,
      price_cents: row.price as number,
      is_active: row.active !== false,
      position: row.position,
    })),
  };
}

/** The default picks of a meal, so a cashier only changes what the customer asks to swap. */
export function comboDefaults(slots: readonly ComboSlot[]): ComboChoice[] {
  const rows = Array.isArray(slots) ? (slots as readonly ComboSlot[]) : [];
  return rows.flatMap((slot) => {
    const options = Array.isArray(slot.options) ? (slot.options as ComboSlotOption[]) : [];
    const defaults = options.filter((option) => option.is_default);
    const picked = defaults.length > 0 ? defaults : slot.min_select === 1 && options.length === 1 ? options : [];
    return picked.slice(0, slot.max_select).map((option) => comboChoiceOf(slot, option));
  });
}

export function comboChoiceOf(slot: ComboSlot, option: ComboSlotOption): ComboChoice {
  return {
    slot_id: slot.id,
    product_id: option.product_id,
    slot: slot.name,
    name: option.name,
    surcharge_cents: option.surcharge_cents,
  };
}

/** Why a meal is not complete yet, or null when it can be added. */
export function comboSelectionError(slots: readonly ComboSlot[], chosen: readonly ComboChoice[]): string | null {
  for (const slot of Array.isArray(slots) ? slots : []) {
    const count = chosen.filter((item) => item.slot_id === slot.id).length;
    if (count < slot.min_select) return `Choose ${slot.min_select === 1 ? "a" : slot.min_select} ${slot.name.toLowerCase()}.`;
    if (count > slot.max_select) return `${slot.name} allows at most ${slot.max_select}.`;
  }
  return null;
}

export function comboDelta(chosen: readonly ComboChoice[] | undefined): number {
  return (Array.isArray(chosen) ? chosen : []).reduce((sum, item) => sum + item.surcharge_cents, 0);
}

/** "Classic burger, Fries, Cola" */
export function comboSummary(chosen: readonly ComboChoice[] | undefined): string {
  return (Array.isArray(chosen) ? chosen : []).map((item) => item.name ?? "").filter(Boolean).join(", ");
}

/** Why a selection is not complete yet, or null when it can be added. */
export function modifierSelectionError(groups: ModifierGroup[], chosen: ModifierChoice[]): string | null {
  for (const group of Array.isArray(groups) ? groups : []) {
    const count = chosen.filter((item) => item.group_id === group.id).length;
    if (count < group.min_select) return `Choose ${group.min_select === 1 ? "a" : group.min_select} ${group.name.toLowerCase()}.`;
    if (count > group.max_select) return `${group.name} allows at most ${group.max_select}.`;
  }
  return null;
}

export function modifierDelta(chosen: readonly ModifierChoice[] | undefined): number {
  return (Array.isArray(chosen) ? chosen : []).reduce((sum, item) => sum + item.price_delta_cents, 0);
}

export function modifierSummary(chosen: readonly ModifierChoice[] | undefined): string {
  return (Array.isArray(chosen) ? chosen : []).map((item) => item.option ?? "").filter(Boolean).join(", ");
}
