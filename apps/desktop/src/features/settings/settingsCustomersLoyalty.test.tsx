import {
  Capability,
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
    enabled: new Set([Capability.Loyalty, Capability.OpenOrders, Capability.MenuModifiers]),
    planned: new Set(),
    foodAndBeverage: true,
    modules: {},
    practice: false,
    policy: DEFAULT_POS_POLICY,
    available: true,
  }),
}));

vi.mock("../checkout/loyalty", () => ({
  loadLoyaltyRules: () =>
    Promise.resolve({
      enabled: true,
      earn_per_unit: 1,
      redeem_cents: 10,
      min_redeem: 100,
      expiry_months: 12,
      tiers: [
        { name: "Silver", min_spend_cents: 0, multiplier_pct: 10_000 },
        { name: "Gold", min_spend_cents: 500_000, multiplier_pct: 15_000 },
      ],
    }),
}));

vi.mock("../../lib/retailClient", () => ({
  retailCall: vi.fn(() => Promise.resolve([])),
  RetailRequestError: class RetailRequestError extends Error {},
}));

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({
      columns,
      data,
      "aria-label": label,
    }: {
      columns: { id?: string; header: unknown; cell?: (row: unknown) => React.ReactNode }[];
      data: unknown[];
      "aria-label"?: string;
    }) =>
      React.createElement(
        "table",
        { "aria-label": label },
        React.createElement(
          "tbody",
          null,
          data.map((row, index) =>
            React.createElement(
              "tr",
              { key: index },
              columns.map((column) =>
                React.createElement("td", { key: column.id ?? String(column.header) }, column.cell?.(row) ?? null),
              ),
            ),
          ),
        ),
      ),
  };
});

import { CustomersLoyaltyPanel } from "./CustomersLoyaltyPanel";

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
    entitlement_revision: 18,
    timezone: "Asia/Dubai",
    ...patch,
  };
}

describe("Settings Customers & Loyalty Screen 07", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps customers managed in Business Pro on the shared route", () => {
    expect(settingsSection("#/settings/customers")).toBe("customers");
    const route = visibleSettings("cafe", true, true).find((item) => item.id === "customers");
    expect(route?.managed).toBe(false);
    expect(route?.label).toBe("Customers & loyalty");
  });

  it("refuses stale settings snapshots", () => {
    const current = settings({ entitlement_revision: 19 });
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 18, updated_at: "2026-12-08T12:00:00Z" }))).toBe(false);
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 20, updated_at: "2026-12-08T12:00:00Z" }))).toBe(true);
  });

  it("renders cafe cards without inventing CUS prefixes, B2B ledger or Save writes", () => {
    const html = renderToStaticMarkup(
      <CustomersLoyaltyPanel
        settings={settings()}
        currency="AED"
        permissions={[Permission.PosAccess, Permission.CustomersManage]}
        offline={false}
      />,
    );
    expect(html).toContain('data-settings-customers-loyalty');
    expect(html).toContain("Customer records");
    expect(html).toContain("Credit &amp; accounts");
    expect(html).toContain("Loyalty program");
    expect(html).toContain("Membership tiers");
    expect(html).toContain("Rules &amp; options");
    expect(html).toContain("Auto (NAME-####)");
    expect(html).toContain("B2B credit ledger");
    expect(html).toContain("Wholesale module blocked for this profile");
    expect(html).toContain("Synced with Business Pro");
    expect(html).toContain("Loading loyalty settings");
    expect(html).toContain("xl:grid-cols-2");
    expect(html).not.toContain("Customer groups");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain('value="CUS"');
    expect(html).not.toContain("Add tier");
    expect(html).not.toContain("Default credit limit");
  });
});
