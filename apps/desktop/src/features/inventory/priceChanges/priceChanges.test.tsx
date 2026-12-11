import type { PriceChange } from "@ai-pos/shared-types";
import { Layers } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { draftImpactLines } from "./PriceChangeImpactPreview";
import { priceChangeTableFilters } from "./PriceChangeFilterDrawer";
import { PriceChangeMetricCard } from "./PriceChangeMetricCard";
import { PriceChangesPageHeader } from "./PriceChangesPageHeader";
import { PriceChangeStatusBadge } from "./PriceChangeStatusBadge";
import {
  EMPTY_PRICE_CHANGE_FILTERS,
  filterPriceChanges,
  priceChangeCreators,
  priceChangeMetrics,
} from "./priceChangeMetrics";

const scheduled: PriceChange = {
  id: "chg-sched",
  name: "Winter Menu Update",
  status: "SCHEDULED",
  run_at: "2026-12-20T06:00:00.000Z",
  note: "Seasonal",
  created_by_name: "Ahsan",
  applied_at: null,
  lines: [
    {
      product_id: "p1",
      sku: "MENU-001",
      name: "Daal Channa",
      current_retail_cents: 500,
      retail_price_cents: 600,
      current_tier_prices: {},
      tier_prices: {},
      previous_retail_cents: null,
      previous_tier_prices: null,
    },
  ],
};

const applied: PriceChange = {
  ...scheduled,
  id: "chg-applied",
  name: "Supplier rise",
  status: "APPLIED",
  applied_at: "2026-12-01T06:00:00.000Z",
  created_by_name: "Sara",
};

const cancelled: PriceChange = {
  ...scheduled,
  id: "chg-cancelled",
  name: "Hold off",
  status: "CANCELLED",
  created_by_name: "Ahsan",
};

describe("price change metrics and filters", () => {
  it("counts KPI values from the full loaded list", () => {
    expect(priceChangeMetrics([scheduled, applied, cancelled])).toEqual({
      total: 3,
      scheduled: 1,
      applied: 1,
      cancelled: 1,
    });
  });

  it("filters by status, creator and search without inventing rows", () => {
    const rows = [scheduled, applied, cancelled];
    expect(filterPriceChanges(rows, { status: "SCHEDULED", creator: "" }, "").map((row) => row.id)).toEqual(["chg-sched"]);
    expect(filterPriceChanges(rows, { status: "ALL", creator: "Ahsan" }, "").map((row) => row.id)).toEqual([
      "chg-sched",
      "chg-cancelled",
    ]);
    expect(filterPriceChanges(rows, EMPTY_PRICE_CHANGE_FILTERS, "daal").map((row) => row.id)).toEqual([
      "chg-sched",
      "chg-applied",
      "chg-cancelled",
    ]);
    expect(filterPriceChanges(rows, EMPTY_PRICE_CHANGE_FILTERS, "winter").map((row) => row.id)).toEqual(["chg-sched"]);
    expect(priceChangeCreators(rows)).toEqual(["Ahsan", "Sara"]);
  });

  it("builds filter drawer status and creator fields", () => {
    const filters = priceChangeTableFilters(EMPTY_PRICE_CHANGE_FILTERS, ["Ahsan"], () => undefined);
    expect(filters.map((filter) => filter.id)).toEqual(["status", "creator"]);
  });
});

describe("price change chrome", () => {
  it("renders header, metric and status badges", () => {
    expect(renderToStaticMarkup(<PriceChangesPageHeader branchLabel="bayrut · Cafe" />)).toContain(
      'data-price-changes-header="true"',
    );
    expect(renderToStaticMarkup(<PriceChangeMetricCard label="Scheduled" value={3} icon={Layers} />)).toContain(
      'data-price-change-metric="Scheduled"',
    );
    expect(renderToStaticMarkup(<PriceChangeStatusBadge status="SCHEDULED" />)).toContain('data-price-change-status="SCHEDULED"');
    expect(renderToStaticMarkup(<PriceChangeStatusBadge status="APPLIED" />)).toContain("Completed");
    expect(renderToStaticMarkup(<PriceChangeStatusBadge status="CANCELLED" />)).toContain("Cancelled");
  });

  it("builds impact preview lines and skips incomplete drafts", () => {
    const { preview, invalidCount } = draftImpactLines([
      { product_id: "p1", name: "Daal", sku: "M1", current: 500, next: "6.00", tiers: {} },
      { product_id: "p2", name: "Blank", sku: "M2", current: 100, next: "", tiers: {} },
      { product_id: "p3", name: "Tier only", sku: "M3", current: 200, next: "", tiers: { TIER_1: "3.00" } },
    ]);
    expect(invalidCount).toBe(1);
    expect(preview).toHaveLength(2);
    expect(preview[0]?.afterCents).toBe(600);
    expect(preview[1]?.afterCents).toBeNull();
  });
});
