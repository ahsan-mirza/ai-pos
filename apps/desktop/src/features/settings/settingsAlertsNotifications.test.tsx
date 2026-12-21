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
    profile: "grocery",
    enabled: new Set([Capability.Fefo, Capability.Repairs, Capability.AxizReach, Capability.Promotions]),
    planned: new Set(),
    foodAndBeverage: false,
    modules: { fefo: { alert_days: 7 } },
    practice: false,
    policy: DEFAULT_POS_POLICY,
    available: true,
  }),
  subscriptionIsLocked: () => false,
}));

import { AlertsNotificationsPanel } from "./AlertsNotificationsPanel";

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
    legal_name: "Bayrut Grocery",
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
    business_profile: "grocery",
    capabilities: [Capability.Fefo],
    planned_capabilities: [],
    purchased_capabilities: [],
    promotional_capabilities: [],
    entitlement_revision: 8,
    entitlement_until: null,
    promotional_until: null,
    subscription_operational: true,
    onboarded: true,
    practice_mode: false,
    module_settings: { fefo: { alert_days: 7 } },
    pos_policy: null,
    updated_at: "2026-12-08T14:32:00Z",
    updated_by_name: null,
    ...patch,
  } as BusinessSettings;
}

describe("Settings Alerts & Notifications Screen 13", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps alerts on the shared managed route", () => {
    expect(settingsSection("#/settings/notifications")).toBe("notifications");
    const route = visibleSettings("grocery", false, false).find((item) => item.id === "notifications");
    expect(route?.managed).toBe(false);
    expect(route?.scope).toBe("business");
    expect(route?.label).toContain("Alerts");
  });

  it("renders compact read-only alert chrome without Save, Add Rule or invented providers", () => {
    const html = renderToStaticMarkup(
      <AlertsNotificationsPanel settings={settings()} offline={false} onNavigate={() => undefined} />,
    );
    expect(html).toContain('data-settings-alerts-notifications');
    expect(html).toContain("Notification Channels");
    expect(html).toContain("Event Alerts");
    expect(html).toContain("Notification Rules");
    expect(html).toContain("Templates &amp; Messages");
    expect(html).toContain("Operational Alerts");
    expect(html).toContain("Synchronization &amp; Ownership");
    expect(html).toContain("Business Pro (Authoritative)");
    expect(html).toContain("All Alerts");
    expect(html).toContain("WhatsApp");
    expect(html).toContain("Email (SMTP)");
    expect(html).toContain("FEFO");
    expect(html).toContain("xl:grid-cols");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
    expect(html).not.toContain(">Add Rule<");
    expect(html).not.toContain("Test Connection");
    expect(html).not.toMatch(/>Disconnect</);
    expect(html).not.toContain("Push (Mobile");
    expect(html).not.toContain("webhook_secret");
    expect(html).not.toContain("low_stock");
  });

  it("shows offline honesty without inventing synced event state", () => {
    const html = renderToStaticMarkup(
      <AlertsNotificationsPanel settings={settings()} offline onNavigate={() => undefined} />,
    );
    expect(html).toContain("Offline snapshot");
    expect(html).toContain("This register is offline");
    expect(html).not.toContain("Save changes");
  });

  it("refuses stale entitlement revisions the same way as other settings screens", () => {
    const current = settings({ entitlement_revision: 9 });
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 8, updated_at: "2026-12-08T12:00:00Z" }))).toBe(false);
  });
});
