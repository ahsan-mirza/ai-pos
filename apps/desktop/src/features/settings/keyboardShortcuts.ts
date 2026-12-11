import type { BusinessProfile } from "@ai-pos/shared-types";

/** Fixed keyboard-wedge facts from `BarcodeWedge.tsx`. */
export const BARCODE_WEDGE = {
  scanGapMs: 50,
  minLength: 4,
  suffix: "Enter" as const,
  surfaces: ["Checkout", "Returns"] as const,
};

export type ShortcutModule = "checkout" | "fnb" | "shell" | "auth" | "global";

export type ShortcutAudience = "all" | "retail" | "fnb" | "native";

export interface ShortcutEntry {
  id: string;
  action: string;
  description: string;
  /** Display chords, e.g. ["F2"] or ["Ctrl", "Enter"]. */
  keys: readonly string[];
  module: ShortcutModule;
  audience: ShortcutAudience;
  status: "active";
}

/**
 * Built-in bindings that exist in the app today.
 * Counts and keyboard-map highlights must come from this list — never invent extras.
 */
export const BUILTIN_SHORTCUTS: readonly ShortcutEntry[] = [
  {
    id: "checkout-search-f2",
    action: "Focus product search",
    description: "Selects the retail checkout search field (F2). Also closes the cart sheet when the cart is open.",
    keys: ["F2"],
    module: "checkout",
    audience: "retail",
    status: "active",
  },
  {
    id: "checkout-search-enter",
    action: "Submit search / scan",
    description: "Runs catalogue lookup from the search field. Auto-adds when there is a single match, serial, or embedded scale barcode.",
    keys: ["Enter"],
    module: "checkout",
    audience: "all",
    status: "active",
  },
  {
    id: "checkout-search-escape",
    action: "Clear search",
    description: "Clears a non-empty product search field.",
    keys: ["Escape"],
    module: "checkout",
    audience: "all",
    status: "active",
  },
  {
    id: "checkout-cart-escape",
    action: "Close cart",
    description: "Closes the cart sheet when no modal backdrop is open.",
    keys: ["Escape"],
    module: "checkout",
    audience: "all",
    status: "active",
  },
  {
    id: "fnb-order-mode-f2",
    action: "Toggle order mode bar",
    description: "Expands or collapses the F&B order-mode bar. Retail search F2 is disabled on food profiles.",
    keys: ["F2"],
    module: "fnb",
    audience: "fnb",
    status: "active",
  },
  {
    id: "fnb-order-mode-escape",
    action: "Collapse order mode",
    description: "Collapses the F&B order-mode bar when expanded.",
    keys: ["Escape"],
    module: "fnb",
    audience: "fnb",
    status: "active",
  },
  {
    id: "shell-fullscreen-f11",
    action: "Toggle fullscreen",
    description: "Toggles native register fullscreen (Tauri). Unavailable in the browser preview.",
    keys: ["F11"],
    module: "shell",
    audience: "native",
    status: "active",
  },
  {
    id: "global-modal-escape",
    action: "Close dialog",
    description: "Dismisses open modals and confirm dialogs across the register.",
    keys: ["Escape"],
    module: "global",
    audience: "all",
    status: "active",
  },
  {
    id: "auth-pin-digits",
    action: "PIN digits",
    description: "Types digits into the unlock PIN when focus is outside an input.",
    keys: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
    module: "auth",
    audience: "all",
    status: "active",
  },
  {
    id: "auth-pin-backspace",
    action: "PIN backspace",
    description: "Removes the last PIN digit on the unlock screen.",
    keys: ["Backspace"],
    module: "auth",
    audience: "all",
    status: "active",
  },
  {
    id: "auth-pin-enter",
    action: "Submit PIN",
    description: "Submits the unlock PIN when complete.",
    keys: ["Enter"],
    module: "auth",
    audience: "all",
    status: "active",
  },
  {
    id: "auth-pin-escape",
    action: "Clear PIN",
    description: "Clears the unlock PIN entry.",
    keys: ["Escape"],
    module: "auth",
    audience: "all",
    status: "active",
  },
  {
    id: "barcode-wedge-enter",
    action: "Keyboard-wedge scan",
    description: `USB wedge buffer (≥${BARCODE_WEDGE.minLength} chars, gap ≤${BARCODE_WEDGE.scanGapMs} ms) fires on Enter when focus is outside text fields.`,
    keys: ["Enter"],
    module: "checkout",
    audience: "all",
    status: "active",
  },
];

export const SHORTCUT_MODULES: { id: ShortcutModule | "all"; label: string }[] = [
  { id: "all", label: "All modules" },
  { id: "checkout", label: "POS (Sales)" },
  { id: "fnb", label: "Food & beverage" },
  { id: "shell", label: "Shell" },
  { id: "auth", label: "Unlock" },
  { id: "global", label: "Global" },
];

export type KeyboardTabId = "overview" | "shortcuts" | "barcode" | "touch";

export const KEYBOARD_TABS: { id: KeyboardTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "shortcuts", label: "Shortcut Keys" },
  { id: "barcode", label: "Barcode & Input" },
  { id: "touch", label: "Touch & Keypad" },
];

/** QWERTY rows for the visual map (display only). */
export const KEYBOARD_LAYOUT_ROWS: readonly (readonly string[])[] = [
  ["Esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"],
  ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "Backspace"],
  ["Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
  ["Caps", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "Enter"],
  ["Shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "Shift"],
  ["Ctrl", "Alt", "Space", "Alt", "Ctrl"],
];

function audienceMatches(audience: ShortcutAudience, foodAndBeverage: boolean, native: boolean): boolean {
  if (audience === "all") return true;
  if (audience === "retail") return !foodAndBeverage;
  if (audience === "fnb") return foodAndBeverage;
  if (audience === "native") return native;
  return true;
}

/** Profile-aware built-in shortcuts for the current register. */
export function shortcutsForProfile(
  _profile: BusinessProfile | string | null | undefined,
  foodAndBeverage: boolean,
  native = true,
): ShortcutEntry[] {
  return BUILTIN_SHORTCUTS.filter((entry) => audienceMatches(entry.audience, foodAndBeverage, native));
}

export function filterShortcuts(
  entries: readonly ShortcutEntry[],
  module: ShortcutModule | "all",
  query: string,
): ShortcutEntry[] {
  const needle = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (module !== "all" && entry.module !== module) return false;
    if (!needle) return true;
    return (
      entry.action.toLowerCase().includes(needle) ||
      entry.description.toLowerCase().includes(needle) ||
      entry.keys.some((key) => key.toLowerCase().includes(needle)) ||
      entry.module.toLowerCase().includes(needle)
    );
  });
}

/** Keys to highlight on the visual map (normalized labels). */
export function highlightedKeys(entries: readonly ShortcutEntry[]): Set<string> {
  const set = new Set<string>();
  for (const entry of entries) {
    for (const key of entry.keys) {
      const normalized = normalizeKeyLabel(key);
      if (normalized) set.add(normalized);
    }
  }
  return set;
}

export function normalizeKeyLabel(key: string): string {
  const raw = key.trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "escape" || lower === "esc") return "Esc";
  if (lower === "backspace") return "Backspace";
  if (lower === "enter" || lower === "return") return "Enter";
  if (lower === "control" || lower === "ctrl") return "Ctrl";
  if (lower === " ") return "Space";
  if (/^f\d{1,2}$/i.test(raw)) return raw.toUpperCase();
  if (/^\d$/.test(raw)) return raw;
  if (raw.length === 1) return raw.toUpperCase();
  return raw;
}

export function formatChord(keys: readonly string[]): string {
  return keys.join(" + ");
}

export function moduleLabel(module: ShortcutModule): string {
  return SHORTCUT_MODULES.find((item) => item.id === module)?.label ?? module;
}

/** Common shortcuts for the overview list (first unique action keys, profile-filtered). */
export function commonShortcuts(entries: readonly ShortcutEntry[], limit = 6): ShortcutEntry[] {
  const seen = new Set<string>();
  const rows: ShortcutEntry[] = [];
  for (const entry of entries) {
    const chord = formatChord(entry.keys);
    if (seen.has(chord) && entry.module === "auth") continue;
    if (entry.id.startsWith("auth-pin-digits")) {
      if (seen.has("digits")) continue;
      seen.add("digits");
    } else {
      seen.add(`${entry.module}:${chord}:${entry.action}`);
    }
    rows.push(entry);
    if (rows.length >= limit) break;
  }
  return rows;
}
