import { describe, expect, it } from "vitest";
import {
  connectivityTab,
  currencySaveEnabled,
  scopeLabel,
  searchSettings,
  settingsLocation,
  settingsSection,
  visibleSettings,
} from "./settingsRoutes";

describe("settings routes", () => {
  it("opens the overview and keeps old bookmarks on the new section", () => {
    expect(settingsSection("#/settings")).toBe("overview");
    expect(settingsSection("#/settings/currency")).toBe("currency");
    expect(settingsSection("#/settings/receipts")).toBe("receipts");
    expect(settingsSection("#/settings/receipt-layout")).toBe("receipts");
    expect(settingsSection("#/settings/hardware")).toBe("connectivity");
    expect(settingsSection("#/settings/sync")).toBe("connectivity");
    expect(settingsSection("#/settings/diagnostics")).toBe("connectivity");
    expect(settingsSection("#/settings/vat")).toBe("tax");
    expect(settingsSection("#/settings/laundry-floor")).toBe("laundry-workflows");
    expect(settingsSection("#/settings/exports")).toBe("export");
    expect(settingsSection("#/settings/missing")).toBe("overview");
    expect(settingsSection("#/laundry/settings")).toBe("overview");
  });

  it("maps legacy hardware and sync hashes onto Connectivity tabs", () => {
    expect(connectivityTab("#/settings/hardware")).toBe("printer");
    expect(connectivityTab("#/settings/sync")).toBe("sync");
    expect(connectivityTab("#/settings/diagnostics")).toBe("data");
    expect(connectivityTab("#/settings/connectivity")).toBe("overview");
    expect(connectivityTab("#/settings/connectivity?tab=network")).toBe("network");
    expect(connectivityTab("#/settings/connectivity?tab=printer")).toBe("printer");
    expect(settingsLocation("hardware")).toBe("#/settings/connectivity?tab=printer");
    expect(settingsLocation("sync")).toBe("#/settings/connectivity?tab=sync");
    expect(settingsLocation("connectivity", "data")).toBe("#/settings/connectivity?tab=data");
    expect(settingsLocation("receipts")).toBe("#/settings/receipts");
  });

  it("hides laundry and staff items unless that profile can use them", () => {
    const grocery = visibleSettings("grocery", false).map((item) => item.id);
    expect(grocery).not.toContain("laundry-services");
    expect(grocery).not.toContain("staff");
    expect(grocery).toContain("currency");
    expect(grocery).toContain("receipts");
    expect(grocery).toContain("connectivity");
    expect(grocery).not.toContain("hardware");
    expect(grocery).not.toContain("sync");
    expect(grocery).not.toContain("diagnostics");
    expect(grocery).not.toContain("export");
    expect(visibleSettings("cafe", false, false).map((item) => item.id)).not.toContain("export");
    expect(visibleSettings("cafe", false, true).map((item) => item.id)).toContain("export");
    const laundry = visibleSettings("laundry", true).map((item) => item.id);
    expect(laundry).toEqual(expect.arrayContaining(["currency", "laundry-services", "staff", "appearance"]));
  });

  it("searches visible labels and keeps business currency out of register settings", () => {
    const routes = visibleSettings("laundry", false);
    expect(searchSettings(routes, "printer").map((item) => item.id)).toEqual(
      expect.arrayContaining(["connectivity", "receipts"]),
    );
    expect(searchSettings(routes, "operations").map((item) => item.id)).toContain("workflows");
    expect(routes.find((item) => item.id === "workflows")?.short).toBe("Workflows");
    expect(routes.find((item) => item.id === "workflows")?.label).toBe("Workflows & operations");
    expect(searchSettings(routes, "exchange").map((item) => item.id)).toEqual(["currency"]);
    expect(searchSettings(routes, "receipt layout").map((item) => item.id)).toEqual(["receipts"]);
    expect(searchSettings(routes, "").length).toBe(0);
    const currency = routes.find((item) => item.id === "currency");
    expect(currency?.group).toBe("business");
    expect(currency?.scope).toBe("business");
    expect(scopeLabel("register", false)).toBe("Register-specific");
    expect(scopeLabel("business", true)).toBe("Read-only on register");
  });

  it("enables save only for a different supported currency the user may change", () => {
    expect(currencySaveEnabled("AED", "AED", true, false)).toBe(false);
    expect(currencySaveEnabled("AED", "USD", false, false)).toBe(false);
    expect(currencySaveEnabled("AED", "USD", true, true)).toBe(false);
    expect(currencySaveEnabled("AED", "USD", true, false)).toBe(true);
    expect(currencySaveEnabled("AED", "XXX", true, false)).toBe(false);
  });
});