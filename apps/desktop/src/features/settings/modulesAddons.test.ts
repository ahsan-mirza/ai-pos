import { Capability } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";
import {
  buildAddonRows,
  buildModuleCatalogue,
  filterModuleCatalogue,
  moduleFilterCounts,
  parseBillingAccess,
  planFeatureBullets,
} from "./modulesAddons";

describe("modulesAddons helpers", () => {
  it("builds an eligible catalogue with enabled planned and addon flags", () => {
    const rows = buildModuleCatalogue({
      profile: "cafe",
      enabled: new Set([Capability.Loyalty, Capability.OpenOrders]),
      planned: new Set(),
      purchased: [Capability.Loyalty],
    });
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.every((row) => row.id)).toBe(true);
    const loyalty = rows.find((row) => row.id === Capability.Loyalty);
    expect(loyalty?.state).toBe("enabled");
    expect(loyalty?.addon).toBe(true);
    const disabled = rows.find((row) => row.id === Capability.DeliveryChannels);
    expect(disabled?.state).toBe("disabled");
  });

  it("filters by status search and add-ons", () => {
    const rows = buildModuleCatalogue({
      profile: "grocery",
      enabled: new Set([Capability.Fefo, Capability.WeighedItems]),
      planned: new Set(),
      purchased: [Capability.Fefo],
    });
    expect(filterModuleCatalogue(rows, "enabled", "").every((row) => row.state === "enabled")).toBe(true);
    expect(filterModuleCatalogue(rows, "addons", "").every((row) => row.addon)).toBe(true);
    expect(filterModuleCatalogue(rows, "all", "weighed").some((row) => row.id === Capability.WeighedItems)).toBe(true);
    const counts = moduleFilterCounts(rows);
    expect(counts.enabled).toBe(2);
    expect(counts.addons).toBe(1);
    expect(counts.all).toBe(rows.length);
  });

  it("marks purchased and promotional add-ons without inventing install rows", () => {
    const rows = buildAddonRows({
      purchased: [Capability.AxizReach],
      promotional: [Capability.AiInsights],
      entitlementUntil: "2099-01-01T00:00:00Z",
      promotionalUntil: "2000-01-01T00:00:00Z",
      now: Date.parse("2026-12-09T00:00:00Z"),
    });
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.id === Capability.AxizReach)?.status).toBe("installed");
    expect(rows.find((row) => row.id === Capability.AiInsights)?.status).toBe("expired");
  });

  it("parses billing access and only lists real feature bullets", () => {
    expect(parseBillingAccess(null)).toBeNull();
    const access = parseBillingAccess({
      state: "ok",
      operational: true,
      ai_allowed: true,
      subscription: {
        plan_name: "Growth",
        plan_code: "growth",
        cycle_name: "Monthly",
        status: "active",
        current_period_end: "2027-01-01T00:00:00Z",
        trial_ends_at: null,
      },
    });
    expect(access?.subscription?.plan_name).toBe("Growth");
    expect(planFeatureBullets(access)).toEqual(["Subscription active", "Operations open", "AI allowed"]);
    expect(planFeatureBullets(null)).toEqual([]);
  });
});
