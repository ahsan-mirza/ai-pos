import {
  acceptBusinessSettings,
  countryTax,
  lineTax,
  type BusinessSettings,
} from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@ai-pos/ui", async () => {
  const React = await import("react");
  return {
    CountryField: ({
      label,
      value,
      disabled,
      onChange,
    }: {
      label: string;
      value: string;
      disabled?: boolean;
      onChange: (iso: string) => void;
    }) =>
      React.createElement(
        "label",
        null,
        label,
        React.createElement("input", {
          "aria-label": label,
          value,
          disabled,
          onChange: (event: { target: { value: string } }) => onChange(event.target.value),
        }),
      ),
    countryOption: (iso: string) => (iso ? { iso, name: iso } : undefined),
    useLocale: () => ({ t: (value: string) => value, locale: "en" }),
    formatDateTime: (value: string | Date) => String(value),
  };
});

vi.mock("../../lib/retailClient", () => ({
  retailCall: vi.fn(() => Promise.reject(new Error("offline in test"))),
  RetailRequestError: class RetailRequestError extends Error {
    offline = false;
    code?: string;
    status?: number;
  },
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

import { TaxInvoicingPanel } from "./TaxInvoicingPanel";
import { settingsSection, visibleSettings } from "./settingsRoutes";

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
    entitlement_revision: 7,
    timezone: "Asia/Dubai",
    country: "AE",
    location: "Dubai",
    vat_registered: true,
    trn: "100123456700003",
    legal_name: "bayrut",
    prices_include_vat: false,
    standard_rate_bps: 500,
    tax_authority: "fta",
    ...patch,
  };
}

describe("Settings Tax & Invoicing Screen 04", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps tax on the shared settings route and allows authorized edits", () => {
    expect(settingsSection("#/settings/tax")).toBe("tax");
    const route = visibleSettings("cafe", true, true).find((item) => item.id === "tax");
    expect(route?.managed).toBe(false);
    expect(route?.scope).toBe("business");
    expect(route?.label).toBe("Tax & invoicing");
  });

  it("uses country tax profiles without inventing unverified rates", () => {
    expect(countryTax("AE").standard_rate_bps).toBe(500);
    expect(countryTax("SA").tax_authority).toBe("zatca");
    expect(countryTax("SA").standard_rate_bps).toBe(1500);
    expect(countryTax("PK").rate_known).toBe(false);
    expect(countryTax("PK").standard_rate_bps).toBeNull();
    expect(countryTax("XX").rate_known).toBe(false);
    expect(countryTax("AE").categories).toEqual(["STANDARD", "ZERO", "EXEMPT"]);
  });

  it("keeps shared tax calculation parity for inclusive and exclusive prices", () => {
    expect(lineTax(10_000, 1, 500, false)).toEqual({ net_cents: 10_000, tax_cents: 500, line_total_cents: 10_500 });
    expect(lineTax(10_500, 1, 500, true)).toEqual({ net_cents: 10_000, tax_cents: 500, line_total_cents: 10_500 });
  });

  it("refuses stale tax settings snapshots", () => {
    const current = settings({ entitlement_revision: 8, trn: "100123456700003" });
    expect(
      acceptBusinessSettings(current, settings({ entitlement_revision: 7, trn: "100000000000003", updated_at: "2026-12-08T12:00:00Z" })),
    ).toBe(false);
    expect(
      acceptBusinessSettings(current, settings({ entitlement_revision: 9, country: "SA", tax_authority: "zatca", updated_at: "2026-12-08T12:00:00Z" })),
    ).toBe(true);
  });

  it("renders compact tax sections, categories and preview without invented invoice series fields", () => {
    const html = renderToStaticMarkup(
      <TaxInvoicingPanel
        settings={settings()}
        currency="AED"
        canManage
        restrictedReason=""
        offline={false}
        onSaved={() => undefined}
        onReload={() => undefined}
      />,
    );
    expect(html).toContain('data-settings-tax-invoicing');
    expect(html).toContain("Tax configuration by country");
    expect(html).toContain("VAT registration");
    expect(html).toContain("Tax calculation");
    expect(html).toContain("Invoice preview");
    expect(html).toContain("Invoice settings");
    expect(html).toContain("VAT categories");
    expect(html).toContain("Rounding &amp; totals");
    expect(html).toContain("Standard VAT");
    expect(html).toContain("Zero rated");
    expect(html).toContain("Exempt");
    expect(html).toContain("Discard changes");
    expect(html).toContain("Save changes");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).not.toContain("Add category");
    expect(html).not.toContain("Next invoice number");
    expect(html).not.toContain(">Invoice prefix<");
    expect(html).not.toContain("Effective From");
    expect(html).not.toContain("VAT Return Frequency");
    expect(html).toContain("register series settings");
  });

  it("stays read-only when the user cannot manage business settings", () => {
    const html = renderToStaticMarkup(
      <TaxInvoicingPanel
        settings={settings({ vat_registered: false, trn: null })}
        currency="AED"
        canManage={false}
        restrictedReason="A branch user cannot change the tenant business identity."
        offline={false}
        onSaved={() => undefined}
        onReload={() => undefined}
      />,
    );
    expect(html).toContain("Read only");
    expect(html).toContain("Not registered");
    expect(html).toContain("A branch user cannot change the tenant business identity.");
    expect(html).not.toContain("Save changes");
  });
});
