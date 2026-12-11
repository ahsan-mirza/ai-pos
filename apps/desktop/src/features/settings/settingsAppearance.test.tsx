import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveTheme } from "../../components/RegisterLayout";
import { DEFAULT_PRIMARY, PRIMARY_PRESETS } from "../../lib/theme";
import { settingsLocation } from "./settingsRoutes";

vi.mock("framer-motion", async () => {
  const React = await import("react");
  return {
    motion: {
      span: ({ children, className }: { children?: import("react").ReactNode; className?: string }) =>
        React.createElement("span", { className }, children),
    },
    useReducedMotion: () => true,
  };
});

vi.mock("../../components/shell/ShellContext", () => ({
  useShell: () => ({
    navigate: vi.fn(),
    session: { mode: "online", user: { permissions: [], full_name: "Cashier" } },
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

vi.mock("../checkout/currency", () => ({
  useBusinessCurrency: () => "AED",
}));

import { RegisterLayoutProvider } from "../../components/RegisterLayout";
import { AppearancePanel } from "./AppearancePanel";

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
  matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
  history: { pushState: () => undefined },
  location: { pathname: "/", search: "", hash: "#/settings/appearance" },
  dispatchEvent: () => true,
});

describe("Settings Appearance & Language Screen 18", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("resolves system theme as a first-class register preference", () => {
    expect(resolveTheme("system")).toBe("system");
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme(null)).toBe("light");
  });

  it("keeps appearance on the register settings route", () => {
    expect(settingsLocation("appearance")).toBe("#/settings/appearance");
    expect(settingsLocation("hardware")).toContain("connectivity");
  });

  it("renders compact cards, live preview and register-local ownership", () => {
    const html = renderToStaticMarkup(
      <RegisterLayoutProvider>
        <AppearancePanel
          cashier="Cashier"
          settings={{
            currency: "AED",
            supported_currencies: ["AED"],
            primary_color: "#112233",
            updated_at: "2026-12-09T12:00:00Z",
            updated_by_name: "Owner",
          }}
        />
      </RegisterLayoutProvider>,
    );
    expect(html).toContain('data-settings-appearance');
    expect(html).toContain("Current configuration");
    expect(html).toContain("Quick settings");
    expect(html).toContain("Theme &amp; color");
    expect(html).toContain("Language &amp; regional");
    expect(html).toContain("Display &amp; layout");
    expect(html).toContain("Accessibility");
    expect(html).toContain('data-appearance-preview');
    expect(html).toContain('data-preview-theme');
    expect(html).toContain('data-preview-density');
    expect(html).toContain("Register local");
    expect(html).toContain("#112233");
    expect(html).toContain("Reset appearance defaults");
    expect(html).toContain("Open receipt language");
    expect(html).toContain("System");
    expect(html).toContain(PRIMARY_PRESETS[0].hex);
    expect(html).toContain(DEFAULT_PRIMARY);
    expect(html).not.toContain("Pending Sync");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Default screen (after login)");
  });

  it("does not edit receipt language on the appearance screen", () => {
    const html = renderToStaticMarkup(
      <RegisterLayoutProvider>
        <AppearancePanel cashier="Cashier" />
      </RegisterLayoutProvider>,
    );
    expect(html).toContain("Receipt language is separate");
    expect(html).toContain("Hardware settings (shared)");
    expect(html).not.toContain('aria-label="Receipt language"');
  });
});
