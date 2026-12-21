import {
  Capability,
  DEFAULT_MODULE_SETTINGS,
  DEFAULT_POS_POLICY,
  Permission,
  acceptBusinessSettings,
  type BusinessSettings,
} from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settingsSection, visibleSettings } from "./settingsRoutes";

vi.mock("../../components/shell/ShellContext", () => ({
  useShell: () => ({
    navigate: vi.fn(),
    session: { mode: "online", user: { permissions: [] } },
    view: "settings",
    busy: false,
    setBusy: () => undefined,
    drawerHeld: false,
    setDrawerHeld: () => undefined,
    setNotifier: () => undefined,
    catalogSummary: null,
    setCatalogSummary: () => undefined,
    registerStatus: null,
    setRegisterStatus: () => undefined,
    onSession: () => undefined,
  }),
}));

vi.mock("../../lib/capabilities", () => ({
  useCapabilities: () => ({
    profile: "cafe",
    enabled: new Set([
      Capability.OpenOrders,
      Capability.Tables,
      Capability.MenuModifiers,
      Capability.Recipes,
      Capability.TipsServiceCharge,
    ]),
    planned: new Set(),
    foodAndBeverage: true,
    modules: DEFAULT_MODULE_SETTINGS,
    practice: false,
    policy: DEFAULT_POS_POLICY,
    available: true,
  }),
}));

import { ProductsInventoryPanel } from "./ProductsInventoryPanel";

const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => memory.clear(),
  key: () => null,
  get length() {
    return memory.size;
  },
};

vi.stubGlobal("localStorage", storage);
vi.stubGlobal("sessionStorage", storage);
vi.stubGlobal("window", {
  localStorage: storage,
  sessionStorage: storage,
  matchMedia: () => ({ matches: true }),
});

function settings(patch: Partial<BusinessSettings> = {}): BusinessSettings {
  return {
    currency: "AED",
    supported_currencies: ["AED"],
    updated_at: "2026-12-08T10:00:00Z",
    updated_by_name: "Owner",
    entitlement_revision: 14,
    timezone: "Asia/Dubai",
    country: "AE",
    prices_include_vat: false,
    vat_registered: true,
    standard_rate_bps: 500,
    module_settings: DEFAULT_MODULE_SETTINGS,
    ...patch,
  };
}

describe("Settings Products & Inventory Screen 06", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps catalogue managed in Business Pro on the shared route", () => {
    expect(settingsSection("#/settings/catalogue")).toBe("catalogue");
    const route = visibleSettings("cafe", true, true).find((item) => item.id === "catalogue");
    expect(route?.managed).toBe(false);
    expect(route?.label).toBe("Products & inventory");
    expect(route?.description).toContain("Catalogue, units, stock rules");
  });

  it("refuses stale settings snapshots", () => {
    const current = settings({ entitlement_revision: 15 });
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 14, updated_at: "2026-12-08T12:00:00Z" }))).toBe(false);
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 16, updated_at: "2026-12-08T12:00:00Z" }))).toBe(true);
  });

  it("renders compact cafe cards without inventing SKU generators or save writes", () => {
    const html = renderToStaticMarkup(
      <ProductsInventoryPanel
        settings={settings()}
        permissions={[Permission.PortalAccess, Permission.PortalInventoryManage]}
        offline={false}
      />,
    );
    expect(html).toContain('data-settings-products-inventory');
    expect(html).toContain("Product catalogue");
    expect(html).toContain("Barcode &amp; labels");
    expect(html).toContain("Inventory &amp; stock rules");
    expect(html).toContain("Pricing &amp; discounts");
    expect(html).toContain("Business profile settings");
    expect(html).toContain("Units, categories &amp; locations");
    expect(html).toContain("Use recipes &amp; ingredients");
    expect(html).toContain("Enable menu modifiers");
    expect(html).toContain("Synced with Business Pro");
    expect(html).toContain("Only a business-wide administrator can change catalogue module settings");
    expect(html).toContain("xl:grid-cols-2");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("move_stock");
    expect(html).toContain("Per product in Inventory");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Auto (PREFIX");
    expect(html).not.toContain("Allow negative stock");
    expect(html).not.toContain("Default margin");
    expect(html).not.toContain("Costing method");
  });

  it("lets a business-wide administrator edit catalogue module settings", () => {
    const html = renderToStaticMarkup(
      <ProductsInventoryPanel
        settings={settings()}
        permissions={[Permission.PortalAccess, Permission.PortalInventoryManage]}
        offline={false}
        canManage
      />,
    );
    expect(html).toContain("Business-wide administrators can edit catalogue module settings");
    expect(html).toContain("Save changes");
    expect(html).not.toContain("Managed in Business Pro. This register shows accepted catalogue");
  });

  it("shows offline status without claiming inventory edits succeeded", () => {
    const html = renderToStaticMarkup(
      <ProductsInventoryPanel settings={settings()} permissions={[Permission.PortalAccess]} offline />,
    );
    expect(html).toContain("Offline snapshot");
    expect(html).toContain("Inventory stays closed while this register is offline.");
  });
});
