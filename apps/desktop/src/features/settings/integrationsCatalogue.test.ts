import { Capability, type DeliveryChannel, type PaymentsConfig } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";
import {
  buildIntegrationsCatalogue,
  filterIntegrations,
  integrationFilterCounts,
} from "./integrationsCatalogue";

const payments: PaymentsConfig = {
  card_provider: {
    name: "simulator",
    label: "Card terminal simulator",
    channel: "CARD",
    configured: true,
    simulated: true,
    missing: [],
  },
  bnpl: [
    {
      name: "tabby",
      label: "Tabby",
      channel: "BNPL",
      configured: false,
      simulated: true,
      missing: ["TABBY_SECRET_KEY"],
    },
  ],
  terminals: [
    {
      id: "t1",
      store_id: "s1",
      provider: "simulator",
      terminal_ref: "SIM-1",
      label: "Front till",
      device_id: null,
      is_active: true,
      last_checked_at: null,
      last_check_ok: null,
    },
  ],
  card_terminal_required: true,
  default_terminal_id: "t1",
  simulator_controls: true,
  production_card_ready: false,
};

const channels: DeliveryChannel[] = [
  {
    id: "c1",
    name: "Talabat Bayrut",
    code: "talabat-bayrut",
    store_id: "s1",
    commission_bps: 2000,
    price_markup_bps: 0,
    auto_accept: false,
    default_prep_minutes: 20,
    is_active: true,
    adapter: "generic",
    webhook_path: "/api/v1/channels/talabat-bayrut/orders",
    created_at: "2026-12-01T00:00:00Z",
  },
];

describe("integrationsCatalogue", () => {
  it("builds payment and delivery rows without inventing marketplace brands", () => {
    const rows = buildIntegrationsCatalogue({
      enabled: new Set([Capability.CardTerminals, Capability.Bnpl, Capability.DeliveryChannels, Capability.DeliveryIntegrations]),
      foodAndBeverage: true,
      payments,
      channels,
      paymentsLoaded: true,
      channelsLoaded: true,
    });
    expect(rows.some((row) => row.name === "Simulator")).toBe(true);
    expect(rows.some((row) => row.name === "Tabby")).toBe(true);
    expect(rows.some((row) => row.name === "Talabat Bayrut")).toBe(true);
    expect(rows.some((row) => row.id === "delivery-integrations")).toBe(true);
    expect(rows.some((row) => row.name === "Receipt printer & cash drawer")).toBe(true);
    expect(rows.map((row) => row.name).join(" ")).not.toMatch(/Xero|QuickBooks|Shopify|Stripe Marketplace/i);
    expect(JSON.stringify(rows)).not.toContain("webhook_secret");
    expect(JSON.stringify(rows)).not.toContain("TABBY_SECRET_KEY=");
  });

  it("hides delivery when the profile is not food and beverage", () => {
    const rows = buildIntegrationsCatalogue({
      enabled: new Set([Capability.DeliveryChannels, Capability.CardTerminals]),
      foodAndBeverage: false,
      payments,
      channels,
      paymentsLoaded: true,
      channelsLoaded: true,
    });
    expect(rows.some((row) => row.category === "delivery")).toBe(false);
    expect(rows.some((row) => row.category === "payments")).toBe(true);
  });

  it("filters and counts without inventing rows", () => {
    const rows = buildIntegrationsCatalogue({
      enabled: new Set([Capability.CardTerminals, Capability.AxizReach]),
      foodAndBeverage: false,
      payments,
      channels: [],
      paymentsLoaded: true,
      channelsLoaded: true,
    });
    const counts = integrationFilterCounts(rows);
    expect(counts.all).toBe(rows.length);
    expect(filterIntegrations(rows, "communication", "").every((row) => row.filters.includes("communication"))).toBe(true);
    expect(filterIntegrations(rows, "all", "does-not-exist")).toEqual([]);
  });
});
