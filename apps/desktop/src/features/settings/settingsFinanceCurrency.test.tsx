import {
  CURRENCY_NAMES,
  acceptBusinessSettings,
  isSupportedCurrency,
  type BusinessSettings,
} from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { currencySaveEnabled } from "./settingsRoutes";
import {
  CurrencyCard,
  ExchangeRateStatus,
  currencyOptionLabel,
  currencySymbol,
  showRate,
  statusLabel,
} from "./CurrencyPanel";
import { SettingsSaveBar, SettingsSection, SettingsStatus, SettingsSwitch } from "./settingsUi";

vi.mock("../../lib/retailClient", () => ({
  retailCall: vi.fn(() => Promise.reject(new Error("offline in test"))),
  RetailRequestError: class RetailRequestError extends Error {
    offline = false;
    code?: string;
    status?: number;
  },
}));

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
  setTimeout,
  clearTimeout,
});

function settings(patch: Partial<BusinessSettings> = {}): BusinessSettings {
  return {
    currency: "AED",
    supported_currencies: ["AED", "USD", "EUR", "GBP", "SAR", "QAR"],
    updated_at: "2026-12-08T10:00:00Z",
    updated_by_name: "Owner",
    entitlement_revision: 3,
    timezone: "Asia/Dubai",
    ...patch,
  };
}

describe("Settings Finance & Currency Screen 03", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("formats currency labels, symbols and rate status without inventing live rates", () => {
    expect(isSupportedCurrency("AED")).toBe(true);
    expect(isSupportedCurrency("XYZ")).toBe(false);
    expect(currencyOptionLabel("AED")).toContain("AED");
    expect(currencyOptionLabel("AED")).toContain(CURRENCY_NAMES.AED);
    expect(currencySymbol("AED").length).toBeGreaterThan(0);
    expect(showRate("0.27229400")).toBe("0.272294");
    expect(statusLabel("live")).toBe("Live");
    expect(statusLabel("cached")).toBe("Cached");
    expect(statusLabel("unavailable")).toBe("Unavailable");
  });

  it("enables save only for a different supported currency the user may change", () => {
    expect(currencySaveEnabled("AED", "AED", true, false)).toBe(false);
    expect(currencySaveEnabled("AED", "USD", false, false)).toBe(false);
    expect(currencySaveEnabled("AED", "USD", true, true)).toBe(false);
    expect(currencySaveEnabled("AED", "USD", true, false)).toBe(true);
  });

  it("keeps newer business settings and refuses stale currency snapshots", () => {
    const current = settings({ entitlement_revision: 5, currency: "AED" });
    expect(
      acceptBusinessSettings(current, settings({ entitlement_revision: 4, currency: "USD", updated_at: "2026-12-08T12:00:00Z" })),
    ).toBe(false);
    expect(
      acceptBusinessSettings(current, settings({ entitlement_revision: 6, currency: "USD", updated_at: "2026-12-08T12:00:00Z" })),
    ).toBe(true);
  });

  it("renders exchange-rate status and refresh without fabricated providers", () => {
    const loading = renderToStaticMarkup(<ExchangeRateStatus board={null} error={null} onRefresh={() => undefined} />);
    expect(loading).toContain("Loading exchange rates");
    expect(loading).toContain("Refresh rates");

    const live = renderToStaticMarkup(
      <ExchangeRateStatus
        board={{
          source_currency: "AED",
          amount_cents: 129950,
          provider: "Open Exchange Rates",
          as_of: "2026-12-08T04:02:00Z",
          status: "live",
          message: null,
          quotes: [],
        }}
        error={null}
        onRefresh={() => undefined}
      />,
    );
    expect(live).toContain("Open Exchange Rates");
    expect(live).toContain("live");

    const failed = renderToStaticMarkup(
      <ExchangeRateStatus board={null} error="Provider unreachable." onRefresh={() => undefined} />,
    );
    expect(failed).toContain("Provider unreachable.");
  });

  it("keeps currency cards selectable and marks the current business currency", () => {
    const html = renderToStaticMarkup(
      <CurrencyCard
        code="USD"
        selected
        current={false}
        example="USD 353.85"
        rateLine="1 AED = 0.272294 USD"
        disabled={false}
        onSelect={() => undefined}
      />,
    );
    expect(html).toContain("USD");
    expect(html).toContain("US dollar");
    expect(html).toContain("Estimated equivalent");
    expect(html).toContain("USD 353.85");
  });

  it("exposes Screen 03 shared switches and save bar without inventing auto-update controls", () => {
    const html = renderToStaticMarkup(
      <SettingsSection title="Exchange rates" description="Reference rates." action={<SettingsStatus tone="ok">Live</SettingsStatus>}>
        <SettingsSwitch checked={false} disabled label="Auto update" onChange={() => undefined} />
        <SettingsSaveBar
          message="Prices keep their numbers. Completed sales retain the currency in which they were recorded."
          dirty
          busy={false}
          canSave
          onDiscard={() => undefined}
          onSave={() => undefined}
        />
      </SettingsSection>,
    );
    expect(html).toContain("Exchange rates");
    expect(html).toContain('role="switch"');
    expect(html).toContain("aria-checked=\"false\"");
    expect(html).toContain("Discard changes");
    expect(html).toContain("Save changes");
    expect(html).toContain("Completed sales retain the currency");
  });
});
