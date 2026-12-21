import {
  Capability,
  DEFAULT_POS_POLICY,
  acceptBusinessSettings,
  type BusinessSettings,
} from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settingsSection, visibleSettings } from "./settingsRoutes";

vi.mock("../../lib/capabilities", () => ({
  useCapabilities: () => ({
    profile: "cafe",
    enabled: new Set([Capability.Loyalty, Capability.OpenOrders, Capability.MenuModifiers, Capability.Recipes]),
    planned: new Set(),
    foodAndBeverage: true,
    modules: {},
    practice: false,
    policy: DEFAULT_POS_POLICY,
    available: true,
  }),
  subscriptionIsLocked: () => false,
}));

vi.mock("../../lib/retailClient", () => {
  class RetailRequestError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }
  return {
    retailCall: vi.fn(() => Promise.reject(new RetailRequestError(404, "billing_unavailable", "Billing is not available for this tenant."))),
    RetailRequestError,
  };
});

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({ "aria-label": label }: { "aria-label"?: string }) =>
      React.createElement("table", { "aria-label": label }),
  };
});

import { ModulesAddonsPanel } from "./ModulesAddonsPanel";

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
vi.stubGlobal("window", {
  localStorage: storage,
  matchMedia: () => ({ matches: true }),
});

function settings(patch: Partial<BusinessSettings> = {}): BusinessSettings {
  return {
    id: "s1",
    legal_name: "Bayrut Cafe",
    trading_name: null,
    store_code: "BAY",
    country: "AE",
    currency: "AED",
    timezone: "Asia/Dubai",
    address_line1: null,
    address_line2: null,
    city: null,
    emirate: null,
    phone: null,
    email: null,
    website: null,
    logo_url: null,
    trn: null,
    vat_registered: false,
    standard_rate_bps: 500,
    prices_include_tax: true,
    invoice_prefix: "INV",
    credit_note_prefix: "CN",
    business_profile: "cafe",
    capabilities: [Capability.Loyalty, Capability.OpenOrders],
    planned_capabilities: [],
    purchased_capabilities: [Capability.Loyalty],
    promotional_capabilities: [],
    entitlement_revision: 12,
    entitlement_until: null,
    promotional_until: null,
    subscription_operational: true,
    onboarded: true,
    practice_mode: false,
    module_settings: null,
    pos_policy: null,
    updated_at: "2026-12-08T14:32:00Z",
    updated_by_name: null,
    ...patch,
  } as BusinessSettings;
}

describe("Settings Modules & Add-ons Screen 10", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps modules on the shared managed route", () => {
    expect(settingsSection("#/settings/modules")).toBe("modules");
    expect(settingsSection("#/settings/addons")).toBe("modules");
    expect(visibleSettings("cafe", false, false).some((item) => item.id === "modules")).toBe(true);
  });

  it("renders compact module cards without inventing Install when the role cannot manage settings", () => {
    const html = renderToStaticMarkup(
      <ModulesAddonsPanel settings={settings()} offline={false} onNavigate={() => undefined} />,
    );
    expect(html).toContain('data-settings-modules-addons');
    expect(html).toContain("Business Profile");
    expect(html).toContain("Current Plan");
    expect(html).toContain("Business Modules");
    expect(html).toContain("Add-ons");
    expect(html).toContain("Module Settings");
    expect(html).toContain("Synchronization &amp; Ownership");
    expect(html).toContain("Business Pro (Authoritative)");
    expect(html).toContain("All Modules");
    expect(html).toContain("xl:grid-cols");
    expect(html).toContain("Loyalty points");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
    expect(html).not.toContain(">Install<");
    expect(html).not.toContain("Manage Subscription");
    expect(html).not.toContain("Manage Plan");
  });

  it("lets a business-wide administrator edit and save business modules", () => {
    const html = renderToStaticMarkup(
      <ModulesAddonsPanel settings={settings()} offline={false} canManage onNavigate={() => undefined} />,
    );
    expect(html).toContain("Save changes");
    expect(html).toContain("Module changes sync with Business Pro");
    expect(html).not.toContain(">Install<");
  });

  it("refuses stale entitlement revisions the same way as other settings screens", () => {
    const current = settings({ entitlement_revision: 13 });
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 12, updated_at: "2026-12-08T12:00:00Z" }))).toBe(false);
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 14, updated_at: "2026-12-08T12:00:00Z" }))).toBe(true);
  });
});
