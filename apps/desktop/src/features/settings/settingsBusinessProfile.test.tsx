import { acceptBusinessSettings, businessIdentityError, type BusinessSettings } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("../../lib/capabilities", () => ({
  useCapabilities: () => ({
    profile: "cafe",
    enabled: new Set(["loyalty", "promotions", "menu_modifiers", "open_orders", "kds", "recipes"]),
    practice: false,
  }),
}));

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
    countryOption: (iso: string) => (iso === "AE" || iso === "SA" ? { iso, name: iso } : undefined),
    useLocale: () => ({ t: (value: string) => value, locale: "en" }),
  };
});

import { BusinessIdentityPanel } from "./BusinessIdentityPanel";
import { BusinessProfilePage } from "./BusinessProfilePage";
import {
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSaveBar,
  SettingsSection,
  SettingsSelect,
  SettingsStatus,
} from "./settingsUi";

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
    supported_currencies: ["AED"],
    updated_at: "2026-12-08T10:00:00Z",
    updated_by_name: "Owner",
    country: "AE",
    location: "Dubai",
    legal_name: "bayrut",
    legal_name_ar: "بيروت",
    entitlement_revision: 4,
    timezone: "Asia/Dubai",
    store_code: "bayrut",
    ...patch,
  };
}

describe("Settings Business Profile Screen 02", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps business type and store code read-only and shows enabled modules", () => {
    const html = renderToStaticMarkup(
      <BusinessProfilePage
        settings={settings()}
        storeCode="bayrut"
        canManage={false}
        restrictedReason="No access"
        offline={false}
        onSaved={() => undefined}
        onReload={() => undefined}
      />,
    );
    expect(html).toContain('data-settings-business-profile');
    expect(html).toContain("Business type &amp; profile");
    expect(html).toContain("Only a business-wide administrator can change identity and modules.");
    expect(html).toContain("Cafe");
    expect(html).toContain("bayrut");
    expect(html).toContain("Enabled modules");
    expect(html).toContain("Loyalty points");
    expect(html).toContain("Promotions");
    expect(html).not.toContain("Enable dine-in");
    expect(html).not.toContain("Enable delivery");
    expect(html).not.toContain("Use recipes");
    expect(html).toContain('aria-readonly="true"');
  });

  it("renders identity fields in a responsive two-column grid", () => {
    const html = renderToStaticMarkup(
      <BusinessIdentityPanel
        settings={settings()}
        storeCode="bayrut"
        canManage
        restrictedReason=""
        offline={false}
        onSaved={() => undefined}
        onReload={() => undefined}
      />,
    );
    expect(html).toContain("Legal name");
    expect(html).toContain("Legal name in Arabic");
    expect(html).toContain("Country");
    expect(html).toContain("Location");
    expect(html).toContain("Store code");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("Discard changes");
    expect(html).toContain("Save changes");
    expect(html).toContain("Synced");
  });

  it("validates required legal name and overlong location", () => {
    expect(businessIdentityError({ legalName: "  ", legalNameAr: "", location: "" })).toBe("Enter the legal name.");
    expect(businessIdentityError({ legalName: "bayrut", legalNameAr: "", location: "x".repeat(121) })).toMatch(/120/);
    expect(businessIdentityError({ legalName: "bayrut", legalNameAr: "بيروت", location: "Dubai" })).toBeNull();
  });

  it("refuses stale settings snapshots so Business Pro wins on newer revisions", () => {
    const current = settings({ entitlement_revision: 5, legal_name: "Current" });
    expect(
      acceptBusinessSettings(
        current,
        settings({ entitlement_revision: 4, legal_name: "Older", updated_at: "2026-12-08T12:00:00Z" }),
      ),
    ).toBe(false);
    expect(
      acceptBusinessSettings(
        current,
        settings({ entitlement_revision: 6, legal_name: "From Business Pro", updated_at: "2026-12-08T12:00:00Z" }),
      ),
    ).toBe(true);
  });

  it("exposes shared Screen 02 form primitives", () => {
    const html = renderToStaticMarkup(
      <SettingsSection title="Business identity" description="Basic business information." action={<SettingsStatus tone="ok">Synced</SettingsStatus>}>
        <SettingsOwnershipBadge />
        <SettingsFormGrid>
          <SettingsField label="Legal name" required>
            <input defaultValue="bayrut" />
          </SettingsField>
          <SettingsSelect readOnly value="cafe" options={[{ value: "cafe", label: "Cafe" }]} />
        </SettingsFormGrid>
        <SettingsSaveBar dirty canSave busy={false} onDiscard={() => undefined} onSave={() => undefined} />
      </SettingsSection>,
    );
    expect(html).toContain("Business identity");
    expect(html).toContain("Synced");
    expect(html).toContain("Platform managed");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("Discard changes");
    expect(html).toContain("Save changes");
  });

  it("hides missing store code instead of inventing one", () => {
    const html = renderToStaticMarkup(
      <BusinessIdentityPanel
        settings={settings({ store_code: undefined })}
        storeCode=""
        canManage={false}
        restrictedReason="Branch users cannot edit identity."
        offline={false}
        onSaved={() => undefined}
        onReload={() => undefined}
      />,
    );
    expect(html).toContain("Branch users cannot edit identity.");
    expect(html).not.toContain(">Store code<");
  });
});
