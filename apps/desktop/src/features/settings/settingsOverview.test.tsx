import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { searchSettings, settingsLocation, settingsNavigationEntries, visibleSettings } from "./settingsRoutes";
import {
  overviewSummaryItems,
  SettingsNavigationCard,
  SettingsOverview,
  SettingsPageHeader,
  SettingsSidebarSearch,
  SettingsSummaryStrip,
} from "./settingsUi";

describe("Settings Overview Screen 01", () => {
  it("keeps Overview out of the navigation card grids", () => {
    const routes = visibleSettings("cafe", true, true);
    const business = settingsNavigationEntries(routes.filter((item) => item.group === "business"));
    const system = settingsNavigationEntries(routes.filter((item) => item.group === "system"));
    expect(business.map((item) => item.id)).not.toContain("overview");
    expect(business.map((item) => item.id)).toEqual(
      expect.arrayContaining([
        "business-profile",
        "currency",
        "tax",
        "sales",
        "catalogue",
        "customers",
        "export",
        "staff",
        "modules",
        "workflows",
        "integrations",
        "notifications",
        "audit",
      ]),
    );
    expect(system.map((item) => item.id)).toEqual([
      "terminal",
      "connectivity",
      "security",
      "appearance",
      "keyboard",
      "updates",
    ]);
    expect(business.find((item) => item.id === "currency")?.label).toBe("Finance & currency");
    expect(business.find((item) => item.id === "staff")?.label).toBe("Staff & permissions");
    expect(business.find((item) => item.id === "modules")?.label).toBe("Modules & add-ons");
    expect(system.find((item) => item.id === "connectivity")?.label).toBe("Connectivity & offline");
  });

  it("filters sidebar search by title and keywords", () => {
    const routes = visibleSettings("cafe", true, true);
    expect(searchSettings(routes, "printer").map((item) => item.id)).toEqual(["connectivity"]);
    expect(searchSettings(routes, "alerts").map((item) => item.id)).toContain("notifications");
    expect(searchSettings(routes, "trn").map((item) => item.id)).toEqual(["tax"]);
    expect(searchSettings(routes, "permissions").map((item) => item.id)).toContain("staff");
    expect(searchSettings(routes, "zzz-missing").length).toBe(0);
  });

  it("maps cards to existing settings routes", () => {
    expect(settingsLocation("business-profile")).toBe("#/settings/business-profile");
    expect(settingsLocation("currency")).toBe("#/settings/currency");
    expect(settingsLocation("hardware")).toBe("#/settings/connectivity?tab=printer");
    expect(settingsLocation("connectivity")).toBe("#/settings/connectivity");
    expect(settingsLocation("staff")).toBe("#/settings/staff");
    expect(settingsLocation("modules")).toBe("#/settings/modules");
    expect(settingsLocation("overview")).toBe("#/settings");
  });

  it("hides empty summary values instead of inventing them", () => {
    const items = overviewSummaryItems({
      businessName: "bayrut",
      profileLabel: "Cafe",
      registerCode: null,
      currency: "AED",
      taxLabel: "",
    });
    expect(items.map((item) => item.id)).toEqual(["business", "profile", "register", "currency", "tax"]);
    const html = renderToStaticMarkup(<SettingsSummaryStrip items={items} />);
    expect(html).toContain("bayrut");
    expect(html).toContain("Cafe");
    expect(html).toContain("AED");
    expect(html).toContain("xl:grid-cols-5");
    expect(html).not.toContain(">Register<");
    expect(html).not.toContain(">Tax<");
    expect(html).not.toContain("Not registered");
  });

  it("renders an activation pill in the overview header", () => {
    const active = renderToStaticMarkup(
      <SettingsPageHeader
        title="Settings"
        subtitle="Manage business operations, register behavior, devices and access."
        business="bayrut"
        typeLabel="Cafe"
        modules={11}
        branch="bayrut"
        activated
        registerCode="R01"
      />,
    );
    expect(active).toContain('data-settings-activation');
    expect(active).toContain("bg-emerald-50");
    expect(active).toContain("Activated");
    expect(active).toContain("Branch");
    expect(active).toContain("Register");
    expect(active).toContain("11 modules");
    expect(active).not.toContain("h-1.5 w-1.5 rounded-full");

    const inactive = renderToStaticMarkup(
      <SettingsPageHeader
        title="Settings"
        subtitle=""
        business="bayrut"
        typeLabel="Cafe"
        modules={0}
        branch="bayrut"
        activated={false}
        registerCode={null}
      />,
    );
    expect(inactive).toContain("Not activated");
    expect(inactive).toContain("bg-zinc-100");
  });

  it("renders overview header status and compact navigation cards", () => {
    const routes = visibleSettings("cafe", true, true);
    const business = routes.filter((item) => item.group === "business");
    const system = routes.filter((item) => item.group === "system");
    const html = renderToStaticMarkup(
      <div>
        <SettingsPageHeader
          title="Settings"
          subtitle="Manage business operations, register behavior, devices and access."
          business="bayrut"
          typeLabel="Cafe"
          modules={11}
          branch="bayrut"
          activated
          registerCode="R01"
        />
        <SettingsSidebarSearch value="" onChange={() => undefined} />
        <SettingsOverview
          business={business}
          system={system}
          onOpen={() => undefined}
          summary={overviewSummaryItems({
            businessName: "bayrut",
            profileLabel: "Cafe",
            registerCode: "R01",
            currency: "AED",
            taxLabel: "Not registered",
          })}
        />
      </div>,
    );
    expect(html).toContain("Manage business operations, register behavior, devices and access.");
    expect(html).toContain('data-settings-activation');
    expect(html).toContain("Activated");
    expect(html).toContain("R01");
    expect(html).toContain("11 modules");
    expect(html).toContain('data-settings-overview');
    expect(html).toContain('data-settings-summary');
    expect(html).toContain('data-settings-nav-grid');
    expect(html).toContain("Business settings");
    expect(html).toContain("System &amp; register");
    expect(html).toContain("Configure how your business works.");
    expect(html).toContain("Configure this register, devices and local operations.");
    expect(html).toContain("Finance &amp; currency");
    expect(html).toContain("Staff &amp; permissions");
    expect(html).toContain("Modules &amp; add-ons");
    expect(html).toContain("grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3");
    expect(html).not.toContain("Settings overview");
    expect(html).not.toContain("Managed in Business Pro");
  });

  it("keeps navigation cards keyboard focusable and chevron-linked", () => {
    const item = visibleSettings("grocery", false).find((route) => route.id === "appearance");
    expect(item).toBeTruthy();
    const html = renderToStaticMarkup(<SettingsNavigationCard item={item!} onOpen={() => undefined} />);
    expect(html).toContain('type="button"');
    expect(html).toContain("Appearance &amp; language");
    expect(html).toContain("min-h-[4.25rem]");
    expect(html).toContain("focus-visible:ring-2");
    expect(html).toContain("lucide-chevron-right");
  });

  it("hides export and staff cards when the profile cannot use them", () => {
    const grocery = settingsNavigationEntries(visibleSettings("grocery", false, false));
    expect(grocery.map((item) => item.id)).not.toContain("export");
    expect(grocery.map((item) => item.id)).not.toContain("staff");
    expect(grocery.map((item) => item.id)).not.toContain("laundry-services");
  });

  it("renders safely when summary data is missing", () => {
    const html = renderToStaticMarkup(
      <SettingsOverview
        business={visibleSettings("cafe", false, false).filter((item) => item.group === "business")}
        system={visibleSettings("cafe", false, false).filter((item) => item.group === "system")}
        onOpen={() => undefined}
        summary={overviewSummaryItems({
          businessName: "bayrut",
          profileLabel: "Cafe",
          registerCode: "",
          currency: "",
          taxLabel: null,
        })}
      />,
    );
    expect(html).toContain('data-settings-overview');
    expect(html).toContain("bayrut");
    expect(html).toContain("Cafe");
    expect(html).not.toContain(">Currency<");
    expect(html).not.toContain(">Register<");
    expect(html).not.toContain(">Tax<");
  });
});
