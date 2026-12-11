import { isBusinessProfile, type ModifierGroup, type ModifierGroupInput } from "@ai-pos/shared-types";

export type ModifierActivityFilter = "all" | "active" | "inactive";
export type ModifierKindFilter = "all" | "choice" | "addon" | "multi";
export type ModifierItemsFilter = "all" | "with" | "empty";

export interface ModifierFilters {
  activity: ModifierActivityFilter;
  kind: ModifierKindFilter;
  items: ModifierItemsFilter;
}

export const EMPTY_MODIFIER_FILTERS: ModifierFilters = {
  activity: "all",
  kind: "all",
  items: "all",
};

/** Derived UI kind from min/max selection rules — not a separate API type field. */
export type ModifierKind = "choice" | "addon" | "multi";

export interface OptionDraft {
  id?: string;
  name: string;
  price: string;
  is_default: boolean;
}

export function modifierKind(group: Pick<ModifierGroup, "min_select" | "max_select">): ModifierKind {
  if (group.max_select > 1 && group.min_select === 0) return "addon";
  if (group.max_select > 1) return "multi";
  return "choice";
}

export function modifierKindLabel(kind: ModifierKind): string {
  if (kind === "addon") return "Add-on";
  if (kind === "multi") return "Multi-select";
  return "Choice";
}

export function modifiersApplicable(profile: string, enabled: ReadonlySet<string>): boolean {
  if (!isBusinessProfile(profile)) return false;
  if (profile !== "restaurant" && profile !== "cafe" && profile !== "quick_service") return false;
  return enabled.has("menu_modifiers");
}

export function modifiersForActiveProfile(
  rows: readonly ModifierGroup[],
  profile: string,
  available: boolean,
  enabled: ReadonlySet<string>,
): ModifierGroup[] {
  if (!available || !modifiersApplicable(profile, enabled)) return [];
  return [...rows];
}

export function filterModifiers(
  rows: readonly ModifierGroup[],
  query: string,
  filters: ModifierFilters,
): ModifierGroup[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((group) => {
    if (filters.activity === "active" && !group.is_active) return false;
    if (filters.activity === "inactive" && group.is_active) return false;
    if (filters.kind !== "all" && modifierKind(group) !== filters.kind) return false;
    const assigned = assignedItemCount(group);
    if (filters.items === "with" && assigned === 0) return false;
    if (filters.items === "empty" && assigned > 0) return false;
    if (!needle) return true;
    const optionNames = group.options.map((option) => option.name).join(" ");
    return `${group.name} ${optionNames}`.toLowerCase().includes(needle);
  });
}

export function activeOptionCount(group: ModifierGroup): number {
  return group.options.filter((option) => option.is_active).length;
}

export function assignedItemCount(group: ModifierGroup): number {
  return group.product_ids?.length ?? 0;
}

export function selectionSummary(group: Pick<ModifierGroup, "min_select" | "max_select">): string {
  const required = group.min_select > 0 ? "Required" : "Optional";
  const picks = group.max_select === 1 ? "one choice" : `up to ${group.max_select}`;
  return `${required} · ${picks}`;
}

export function modifierPageCopy(profile: string): { title: string; subtitle: string; searchPlaceholder: string; itemLabel: string } {
  if (profile === "quick_service") {
    return {
      title: "Modifiers",
      subtitle: "Meal customizations, extras and combo options cashiers pick at the till.",
      searchPlaceholder: "Search modifiers by name…",
      itemLabel: "Menu items",
    };
  }
  if (profile === "cafe") {
    return {
      title: "Modifiers",
      subtitle: "Drink options, add-ons and preparation choices for cafe menu items.",
      searchPlaceholder: "Search modifiers by name…",
      itemLabel: "Menu items",
    };
  }
  return {
    title: "Modifiers",
    subtitle: "Manage item modifiers such as add-ons, extras and custom options for menu items.",
    searchPlaceholder: "Search modifiers by name…",
    itemLabel: "Menu items",
  };
}

/** Mirror `ModifierGroupIn` / `ModifierOptionIn` in `apps/api/app/schemas/menu.py`. */
export const MODIFIER_NAME_MAX = 80;
export const MODIFIER_MIN_SELECT_MAX = 20;
export const MODIFIER_MAX_SELECT_MAX = 20;
export const MODIFIER_OPTIONS_MAX = 40;
export const MODIFIER_PRICE_DELTA_CENTS_MAX = 1_000_000;

export function toCents(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return 0;
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const cents = Math.round(Number(trimmed) * 100);
  if (Math.abs(cents) > MODIFIER_PRICE_DELTA_CENTS_MAX) return null;
  return cents;
}

export interface ModifierFieldErrors {
  name?: string;
  minSelect?: string;
  maxSelect?: string;
  options?: string;
  defaults?: string;
  optionNames?: Record<number, string>;
  optionPrices?: Record<number, string>;
}

export function validateModifierDraftFields(input: {
  name: string;
  minSelect: string;
  maxSelect: string;
  options: readonly OptionDraft[];
}): ModifierFieldErrors {
  const errors: ModifierFieldErrors = {};
  const optionNames: Record<number, string> = {};
  const optionPrices: Record<number, string> = {};
  const trimmedName = input.name.trim();
  if (trimmedName.length < 1) errors.name = "Name the group, e.g. Milk or Size.";
  else if (trimmedName.length > MODIFIER_NAME_MAX) errors.name = `Group name is at most ${MODIFIER_NAME_MAX} characters.`;

  const min = Number(input.minSelect);
  const max = Number(input.maxSelect);
  if (!Number.isInteger(min) || min < 0 || min > MODIFIER_MIN_SELECT_MAX) {
    errors.minSelect = `Minimum selection must be a whole number from 0 to ${MODIFIER_MIN_SELECT_MAX}.`;
  }
  if (!Number.isInteger(max) || max < 1 || max > MODIFIER_MAX_SELECT_MAX) {
    errors.maxSelect = `Maximum selection must be a whole number from 1 to ${MODIFIER_MAX_SELECT_MAX}.`;
  }
  if (!errors.minSelect && !errors.maxSelect && max < min) {
    errors.maxSelect = "A group cannot require more choices than it allows.";
  }
  if (input.options.length < 1) errors.options = "Add at least one option.";
  else if (input.options.length > MODIFIER_OPTIONS_MAX) {
    errors.options = `A group can have at most ${MODIFIER_OPTIONS_MAX} options.`;
  }

  const names = new Set<string>();
  input.options.forEach((option, index) => {
    const name = option.name.trim();
    if (!name) optionNames[index] = "Every option needs a name.";
    else if (name.length > MODIFIER_NAME_MAX) optionNames[index] = `Option name is at most ${MODIFIER_NAME_MAX} characters.`;
    else if (names.has(name.toLowerCase())) optionNames[index] = `Duplicate option name: ${name}.`;
    else names.add(name.toLowerCase());
    if (toCents(option.price) === null) optionPrices[index] = "Enter option prices like 2.50 or -1.00.";
  });
  if (Object.keys(optionNames).length > 0) errors.optionNames = optionNames;
  if (Object.keys(optionPrices).length > 0) errors.optionPrices = optionPrices;

  if (!errors.maxSelect && Number.isInteger(max)) {
    const defaults = input.options.filter((option) => option.is_default).length;
    if (defaults > max) errors.defaults = "More default options than the group allows.";
  }
  if (!errors.minSelect && Number.isInteger(min) && input.options.length < min) {
    errors.options = "A required group needs at least that many options.";
  }
  return errors;
}

export function firstModifierFieldError(errors: ModifierFieldErrors): string | null {
  if (errors.name) return errors.name;
  if (errors.minSelect) return errors.minSelect;
  if (errors.maxSelect) return errors.maxSelect;
  if (errors.options) return errors.options;
  if (errors.defaults) return errors.defaults;
  const nameIssue = errors.optionNames ? Object.values(errors.optionNames)[0] : undefined;
  if (nameIssue) return nameIssue;
  const priceIssue = errors.optionPrices ? Object.values(errors.optionPrices)[0] : undefined;
  if (priceIssue) return priceIssue;
  return null;
}

export function centsToPriceInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function emptyOptionDraft(): OptionDraft {
  return { name: "", price: "", is_default: false };
}

export function draftsFromGroup(group: ModifierGroup | null): OptionDraft[] {
  const active = group?.options.filter((option) => option.is_active) ?? [];
  if (active.length === 0) return [emptyOptionDraft()];
  return active.map((option) => ({
    id: option.id,
    name: option.name,
    price: centsToPriceInput(option.price_delta_cents),
    is_default: option.is_default,
  }));
}

export function validateModifierDraft(input: {
  name: string;
  minSelect: string;
  maxSelect: string;
  options: readonly OptionDraft[];
}): string | null {
  return firstModifierFieldError(validateModifierDraftFields(input));
}

export function buildModifierInput(input: {
  name: string;
  minSelect: string;
  maxSelect: string;
  isActive: boolean;
  position?: number;
  options: readonly OptionDraft[];
}): ModifierGroupInput {
  return {
    name: input.name.trim(),
    min_select: Number(input.minSelect) || 0,
    max_select: Math.max(1, Number(input.maxSelect) || 1),
    position: input.position,
    is_active: input.isActive,
    options: input.options.map((option) => ({
      ...(option.id ? { id: option.id } : {}),
      name: option.name.trim(),
      price_delta_cents: toCents(option.price) ?? 0,
      is_default: option.is_default,
      is_active: true,
    })),
  };
}

export function groupPayload(group: ModifierGroup, active = group.is_active): ModifierGroupInput {
  return {
    name: group.name,
    min_select: group.min_select,
    max_select: group.max_select,
    position: group.position,
    is_active: active,
    options: group.options
      .filter((option) => option.is_active)
      .map((option) => ({
        id: option.id,
        name: option.name,
        price_delta_cents: option.price_delta_cents,
        is_default: option.is_default,
        is_active: true,
      })),
  };
}
