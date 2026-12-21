import {
  Capability,
  DEFAULT_POS_POLICY,
  acceptBusinessSettings,
  type BusinessSettings,
  type PaymentsConfig,
} from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settingsSection, visibleSettings } from "./settingsRoutes";

const payments: PaymentsConfig = {
  card_provider: {
    name: "ngenius",
    label: "N-Genius",
    channel: "CARD",
    configured: true,
    simulated: false,
    missing: [],
  },
  bnpl: [],
  terminals: [],
  card_terminal_required: false,
  default_terminal_id: null,
  simulator_controls: false,
  production_card_ready: false,
};

vi.mock("../../lib/capabilities", () => ({
  useCapabilities: () => ({
    profile: "cafe",
    enabled: new Set([
      Capability.CardTerminals,
      Capability.DeliveryChannels,
      Capability.DeliveryIntegrations,
      Capability.AxizReach,
      Capability.OpenOrders,
    ]),
    planned: new Set(),
    foodAndBeverage: true,
    modules: {},
    practice: false,
    policy: DEFAULT_POS_POLICY,
    available: true,
  }),
}));

vi.mock("../checkout/integratedPay", () => ({
  loadPaymentsConfig: vi.fn(() => Promise.resolve(payments)),
}));

vi.mock("../orders/ordersClient", () => ({
  channelsApi: {
    list: vi.fn(() =>
      Promise.resolve([
        {
          id: "c1",
          name: "Careem Cafe",
          code: "careem-cafe",
          store_id: "s1",
          commission_bps: 1500,
          price_markup_bps: 0,
          auto_accept: false,
          default_prep_minutes: 15,
          is_active: true,
          adapter: "generic",
          webhook_path: "/api/v1/channels/careem-cafe/orders",
          created_at: "2026-12-01T00:00:00Z",
        },
      ]),
    ),
  },
}));

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({ "aria-label": label }: { "aria-label"?: string }) =>
      React.createElement("table", { "aria-label": label }),
  };
});

import { IntegrationsPanel } from "./IntegrationsPanel";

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
    capabilities: [Capability.CardTerminals, Capability.DeliveryChannels],
    planned_capabilities: [],
    purchased_capabilities: [],
    promotional_capabilities: [],
    entitlement_revision: 9,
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

describe("Settings Integrations Screen 12", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps integrations on the shared managed route", () => {
    expect(settingsSection("#/settings/integrations")).toBe("integrations");
    const route = visibleSettings("cafe", false, false).find((item) => item.id === "integrations");
    expect(route?.managed).toBe(false);
    expect(route?.scope).toBe("business");
  });

  it("renders compact read-only integration chrome without Install, Save or secrets", () => {
    const html = renderToStaticMarkup(
      <IntegrationsPanel settings={settings()} offline={false} onNavigate={() => undefined} />,
    );
    expect(html).toContain('data-settings-integrations');
    expect(html).toContain("Available Integrations");
    expect(html).toContain("Connected Integrations");
    expect(html).toContain("Sync &amp; Health");
    expect(html).toContain("Synchronization &amp; Ownership");
    expect(html).toContain("Business Pro (Authoritative)");
    expect(html).toContain("All Integrations");
    expect(html).toContain("xl:grid-cols");
    expect(html).toContain("Receipt printer");
    expect(html).toContain("Customer messaging");
    expect(html).toContain("Delivery Integrations");
    expect(html).toContain("Managed in Business Pro");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
    expect(html).not.toContain(">Install<");
    expect(html).not.toContain("Disconnect");
    expect(html).not.toContain("webhook_secret");
    expect(html).not.toContain("Xero");
    expect(html).not.toContain("QuickBooks");
  });

  it("shows an offline honesty note without claiming Synced Connected inventables", () => {
    const html = renderToStaticMarkup(
      <IntegrationsPanel settings={settings()} offline onNavigate={() => undefined} />,
    );
    expect(html).toContain("Offline snapshot");
    expect(html).toContain("This register is offline");
    expect(html).not.toContain("Save changes");
  });

  it("refuses stale entitlement revisions the same way as other settings screens", () => {
    const current = settings({ entitlement_revision: 10 });
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 9, updated_at: "2026-12-08T12:00:00Z" }))).toBe(false);
  });
});
