import type { ComboSlot, MenuPriceOption, ModifierGroup, ModifierOption, RegisterMenu } from "@ai-pos/shared-types";
import { useSyncExternalStore } from "react";
import { env, previewHeaders } from "../../config/env";
import { hasCapability } from "../../lib/capabilities";
import { cachedMenu, inTauri } from "../../lib/tauri";

const EMPTY: RegisterMenu = { groups: [], products: {}, combos: {} };
let current: RegisterMenu = EMPTY;
const listeners = new Set<() => void>();

function asList<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** A cached or partial menu must stay sellable. Missing lists become empty lists. */
export function normalizeMenu(raw: unknown): RegisterMenu {
  const menu = asRecord(raw);
  const products: Record<string, string[]> = {};
  for (const [productId, ids] of Object.entries(asRecord(menu.products))) {
    products[productId] = asList<string>(ids).filter((id) => typeof id === "string");
  }
  const combos: Record<string, ComboSlot[]> = {};
  for (const [productId, slots] of Object.entries(asRecord(menu.combos))) {
    combos[productId] = asList<ComboSlot>(slots).map((slot) => ({
      ...slot,
      options: asList(slot?.options),
    }));
  }
  const priceOptions: Record<string, MenuPriceOption[]> = {};
  for (const [productId, options] of Object.entries(asRecord(menu.price_options))) {
    priceOptions[productId] = asList<MenuPriceOption>(options);
  }
  const groups = asList<ModifierGroup>(menu.groups)
    .filter((group) => Boolean(group) && typeof group.id === "string")
    .map((group) => ({
      ...group,
      options: asList<ModifierOption>(group.options),
    }));
  return { groups, products, combos, price_options: priceOptions };
}

async function fetchMenu(): Promise<RegisterMenu> {
  if (inTauri()) {
    const core = await import("@tauri-apps/api/core");
    return normalizeMenu(await core.invoke<RegisterMenu>("refresh_menu"));
  }
  const response = await fetch(`${env.apiBaseUrl}/api/v1/menu/register`, { headers: previewHeaders() });
  return response.ok ? normalizeMenu(await response.json()) : EMPTY;
}

let menuInflight: Promise<RegisterMenu> | null = null;

/** Paint the menu already stored on this till. Does not call the API. */
export async function loadCachedMenu(): Promise<RegisterMenu> {
  if (!hasCapability("menu_modifiers")) {
    current = EMPTY;
  } else if (inTauri()) {
    try {
      current = normalizeMenu(await cachedMenu());
    } catch {
      // Keep the last menu this session saw.
    }
  }
  for (const listener of listeners) listener();
  return current;
}

/** Worker refresh of the live menu. Screens paint `loadCachedMenu` first. */
export async function refreshMenu(): Promise<RegisterMenu> {
  if (menuInflight) return menuInflight;
  menuInflight = (async () => {
    if (!hasCapability("menu_modifiers")) {
      current = EMPTY;
    } else {
      try {
        current = normalizeMenu(await fetchMenu());
      } catch {
        await loadCachedMenu();
      }
    }
    for (const listener of listeners) listener();
    return current;
  })().finally(() => {
    menuInflight = null;
  });
  return menuInflight;
}

export function groupsFor(menu: RegisterMenu, productId: string): ModifierGroup[] {
  const safe = normalizeMenu(menu);
  const ids = safe.products[productId] ?? [];
  return ids.map((id) => safe.groups.find((group) => group.id === id)).filter((group): group is ModifierGroup => group !== undefined);
}

/** The slots of a meal, or an empty list for an ordinary item. */
export function combosFor(menu: RegisterMenu, productId: string): ComboSlot[] {
  const slots = normalizeMenu(menu).combos?.[productId] ?? [];
  return Array.isArray(slots) ? slots : [];
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMenu(): RegisterMenu {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
