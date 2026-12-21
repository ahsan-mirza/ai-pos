import {
  Capability,
  DEFAULT_MODULE_SETTINGS,
  DEFAULT_POS_POLICY,
  acceptBusinessSettings,
  resolvePosPolicy,
  type BusinessSettings,
  type PosPolicy,
} from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settingsSection, visibleSettings } from "./settingsRoutes";

const policy: PosPolicy = resolvePosPolicy({
  ...DEFAULT_POS_POLICY,
  discounts: { ...DEFAULT_POS_POLICY.discounts, default_limit_bps: 1500 },
  returns: { ...DEFAULT_POS_POLICY.returns, window_days: 14, exchange_window_days: 7 },
});

vi.mock("../../lib/capabilities", () => ({
  useCapabilities: () => ({
    profile: "cafe",
    enabled: new Set([
      Capability.OpenOrders,
      Capability.Tables,
      Capability.SplitBills,
      Capability.TipsServiceCharge,
    ]),
    planned: new Set(),
    foodAndBeverage: true,
    modules: {
      ...DEFAULT_MODULE_SETTINGS,
      tips_service_charge: {
        service_charge_bps: 1000,
        service_charge_taxable: true,
        dine_in_only: true,
        min_covers: 0,
        tip_presets_bps: [1000, 1500, 2000],
      },
    },
    practice: false,
    policy,
    available: true,
  }),
}));

import { SalesPosRulesPanel } from "./SalesPosRulesPanel";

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
    currency: "AED",
    supported_currencies: ["AED", "USD"],
    updated_at: "2026-12-08T10:00:00Z",
    updated_by_name: "Owner",
    entitlement_revision: 11,
    timezone: "Asia/Dubai",
    country: "AE",
    vat_registered: true,
    prices_include_vat: false,
    standard_rate_bps: 500,
    pos_policy: policy,
    module_settings: {
      ...DEFAULT_MODULE_SETTINGS,
      tips_service_charge: {
        service_charge_bps: 1000,
        service_charge_taxable: true,
        dine_in_only: true,
        min_covers: 0,
        tip_presets_bps: [1000, 1500, 2000],
      },
    },
    ...patch,
  };
}

describe("Settings Sales & POS Rules Screen 05", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps sales managed in Business Pro on the shared settings route", () => {
    expect(settingsSection("#/settings/sales")).toBe("sales");
    expect(settingsSection("#/settings/till-rules")).toBe("sales");
    const route = visibleSettings("cafe", true, true).find((item) => item.id === "sales");
    expect(route?.managed).toBe(false);
    expect(route?.scope).toBe("business");
    expect(route?.label).toBe("Sales & POS rules");
  });

  it("resolves till policy defaults without inventing extra sections", () => {
    const resolved = resolvePosPolicy(null);
    expect(resolved.discounts.default_limit_bps).toBe(1000);
    expect(resolved.returns.window_days).toBe(30);
    expect(resolved.voids.manager_pin_after_dispatch).toBe(true);
    expect(resolved.gift_cards.min_cents).toBe(1000);
  });

  it("refuses stale policy snapshots so Business Pro revisions win", () => {
    const current = settings({ entitlement_revision: 12 });
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 11, updated_at: "2026-12-08T12:00:00Z" }))).toBe(false);
    expect(acceptBusinessSettings(current, settings({ entitlement_revision: 13, updated_at: "2026-12-08T12:00:00Z" }))).toBe(true);
  });

  it("renders compact cafe cards for discounts, voids, tax, tips and POS behaviour", () => {
    const html = renderToStaticMarkup(
      <SalesPosRulesPanel settings={settings()} currency="AED" offline={false} />,
    );
    expect(html).toContain('data-settings-sales-pos-rules');
    expect(html).toContain("Sales rules");
    expect(html).toContain("Order cancellations");
    expect(html).toContain("Taxes on sales");
    expect(html).toContain("Tips &amp; service charges");
    expect(html).toContain("POS behaviour");
    expect(html).toContain("Rounding &amp; totals");
    expect(html).toContain("15%");
    expect(html).toContain("Only a business-wide administrator can change till rules");
    expect(html).toContain("xl:grid-cols-2");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("Open tabs / orders");
    expect(html).toContain("Split bills");
    expect(html).toContain("Service charge");
    expect(html).not.toContain("Returns &amp; refunds");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Auto close bill");
    expect(html).not.toContain("SKU generation");
  });

  it("lets a business-wide administrator edit and save till rules", () => {
    const html = renderToStaticMarkup(
      <SalesPosRulesPanel settings={settings()} currency="AED" offline={false} canManage />,
    );
    expect(html).toContain("Business-wide administrators can edit till rules");
    expect(html).toContain("Save changes");
    expect(html).toContain('inputMode="decimal"');
    expect(html).toContain('placeholder="10 · 15 · 20"');
    expect(html).toContain("Open tabs / orders");
    expect(html).not.toContain("Managed in Business Pro. This register shows the accepted till rules");
  });

  it("shows offline sync status without claiming a live write succeeded", () => {
    const html = renderToStaticMarkup(
      <SalesPosRulesPanel settings={settings()} currency="AED" offline />,
    );
    expect(html).toContain("Offline snapshot");
    expect(html).toContain("Historical bills keep the discount");
  });
});
