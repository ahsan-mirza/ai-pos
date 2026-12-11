import { describe, expect, it } from "vitest";
import {
  BARCODE_WEDGE,
  BUILTIN_SHORTCUTS,
  filterShortcuts,
  highlightedKeys,
  normalizeKeyLabel,
  shortcutsForProfile,
} from "./keyboardShortcuts";

describe("keyboardShortcuts catalog", () => {
  it("matches BarcodeWedge fixed facts", () => {
    expect(BARCODE_WEDGE.scanGapMs).toBe(50);
    expect(BARCODE_WEDGE.minLength).toBe(4);
    expect(BARCODE_WEDGE.suffix).toBe("Enter");
  });

  it("filters retail vs fnb audiences without inventing rows", () => {
    const retail = shortcutsForProfile("electronics_wholesale", false, true);
    const fnb = shortcutsForProfile("cafe", true, true);
    expect(retail.some((row) => row.id === "checkout-search-f2")).toBe(true);
    expect(retail.some((row) => row.id === "fnb-order-mode-f2")).toBe(false);
    expect(fnb.some((row) => row.id === "fnb-order-mode-f2")).toBe(true);
    expect(fnb.some((row) => row.id === "checkout-search-f2")).toBe(false);
    expect(retail.length).toBeLessThanOrEqual(BUILTIN_SHORTCUTS.length);
  });

  it("hides native-only shortcuts in browser preview", () => {
    const browser = shortcutsForProfile("cafe", false, false);
    expect(browser.some((row) => row.id === "shell-fullscreen-f11")).toBe(false);
  });

  it("builds highlight keys and search filters from the catalog", () => {
    const retail = shortcutsForProfile("grocery", false, true);
    const keys = highlightedKeys(retail);
    expect(keys.has("F2")).toBe(true);
    expect(keys.has("Esc")).toBe(true);
    expect(keys.has("Enter")).toBe(true);
    expect(normalizeKeyLabel("escape")).toBe("Esc");
    const filtered = filterShortcuts(retail, "checkout", "search");
    expect(filtered.every((row) => row.module === "checkout")).toBe(true);
    expect(filtered.length).toBeGreaterThan(0);
  });
});
