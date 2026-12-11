import { isMenuSkuHidden } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Layers, Tag } from "lucide-react";
import type { PriceChangeRow, PricingDisplayRow } from "../api";
import { MarginIndicator } from "./MarginIndicator";
import { PriceChangePreview } from "./PriceChangePreview";
import { PriceDisplay } from "./PriceDisplay";
import { PricingMetricCard } from "./PricingMetricCard";
import { PricingPageHeader } from "./PricingPageHeader";
import { PricingCategoryBadge, PricingPortionBadge, PricingStatusBadge } from "./PricingRow";
import {
  EMPTY_PRICING_FILTERS,
  filterPricingRows,
  marginPercent,
  portionCount,
  pricingMetrics,
} from "./pricingMetrics";
import { pricingTableFilters } from "./PricingFilterDrawer";

const daal = {
  product_id: "daal",
  sku: "MENU-001",
  name: "Daal Channa",
  brand: null,
  category: "Daal",
  category_id: "cat-daal",
  is_serialized: false,
  retail_price_cents: 500,
  min_order_quantity: 1,
  sellable_units: [],
  prices: [],
  is_active: true,
  unit_cost_cents: 220,
  price_options: [
    { id: "half", product_id: "daal", name: "Half", price_cents: 500, sku: null, is_active: true, position: 0 },
    { id: "full", product_id: "daal", name: "Full", price_cents: 600, sku: null, is_active: true, position: 1 },
  ],
} as PricingDisplayRow;

const fries = {
  product_id: "fries",
  sku: "MENU-003",
  name: "French Fries",
  brand: null,
  category: "Sides",
  category_id: "cat-sides",
  is_serialized: false,
  retail_price_cents: 800,
  min_order_quantity: 1,
  sellable_units: [],
  prices: [],
  is_active: false,
  unit_cost_cents: null,
} as PricingDisplayRow;

describe("pricing metrics", () => {
  it("counts priced items and portions from the full row set", () => {
    const metrics = pricingMetrics([daal, fries], []);
    expect(metrics.pricedItems).toBe(2);
    expect(metrics.withPortions).toBe(1);
    expect(metrics.increases30d).toBe(0);
    expect(metrics.decreases30d).toBe(0);
  });

  it("counts 30-day increases and decreases from applied price changes", () => {
    const changes: PriceChangeRow[] = [
      {
        id: "chg-1",
        name: "Lunch bump",
        status: "APPLIED",
        run_at: new Date().toISOString(),
        applied_at: new Date().toISOString(),
        note: "",
        created_by_name: "Ahsan",
        lines: [
          {
            product_id: "daal",
            sku: "MENU-001",
            name: "Daal Channa",
            current_retail_cents: 400,
            previous_retail_cents: 400,
            retail_price_cents: 500,
            current_tier_prices: {},
            tier_prices: {},
            previous_tier_prices: {},
          },
          {
            product_id: "fries",
            sku: "MENU-003",
            name: "French Fries",
            current_retail_cents: 900,
            previous_retail_cents: 900,
            retail_price_cents: 800,
            current_tier_prices: {},
            tier_prices: {},
            previous_tier_prices: {},
          },
        ],
      },
    ];
    const metrics = pricingMetrics([daal, fries], changes);
    expect(metrics.increases30d).toBe(1);
    expect(metrics.decreases30d).toBe(1);
  });

  it("leaves 30-day metrics null when changes were not loaded", () => {
    const metrics = pricingMetrics([daal], null);
    expect(metrics.increases30d).toBeNull();
    expect(metrics.decreases30d).toBeNull();
  });
});

describe("margin and filters", () => {
  it("computes margin from price and cost only", () => {
    expect(marginPercent(500, 220)).toBe(56);
    expect(marginPercent(500, null)).toBeNull();
    expect(marginPercent(0, 100)).toBeNull();
  });

  it("filters by status and portions without inventing rows", () => {
    expect(filterPricingRows([daal, fries], { ...EMPTY_PRICING_FILTERS, activity: "inactive" }).map((row) => row.product_id)).toEqual([
      "fries",
    ]);
    expect(filterPricingRows([daal, fries], { ...EMPTY_PRICING_FILTERS, portion: "portions" }).map((row) => row.product_id)).toEqual([
      "daal",
    ]);
    expect(portionCount(daal)).toBe(2);
    expect(portionCount(fries)).toBe(1);
  });

  it("builds filter drawer descriptors", () => {
    const filters = pricingTableFilters(EMPTY_PRICING_FILTERS, ["Daal"], ["Brand"], { showPortions: true, showBrand: true }, () => undefined);
    expect(filters.map((filter) => filter.id)).toEqual(["category", "activity", "brand", "portion"]);
  });
});

describe("pricing building blocks", () => {
  it("renders the page header and metric cards", () => {
    expect(
      renderToStaticMarkup(
        <PricingPageHeader branchLabel="bayrut · Cafe" onViewPos={() => undefined} />,
      ),
    ).toContain("Pricing");
    expect(renderToStaticMarkup(<PricingMetricCard label="Priced items" value={82} icon={Tag} />)).toContain("82");
    expect(renderToStaticMarkup(<PricingMetricCard label="With portions" value={28} icon={Layers} tone="violet" />)).toContain(
      "With portions",
    );
  });

  it("formats prices and margins without fabricating cost", () => {
    expect(renderToStaticMarkup(<PriceDisplay cents={500} currency="AED" />)).toContain("5.00");
    expect(renderToStaticMarkup(<PriceDisplay cents={null} currency="AED" />)).toContain("—");
    expect(renderToStaticMarkup(<MarginIndicator priceCents={500} costCents={220} />)).toContain("56.0%");
    expect(renderToStaticMarkup(<MarginIndicator priceCents={500} costCents={null} />)).toContain("—");
  });

  it("renders row badges and preview lines", () => {
    expect(renderToStaticMarkup(<PricingCategoryBadge category="Burgers" />)).toContain("Burgers");
    expect(renderToStaticMarkup(<PricingPortionBadge row={daal} />)).toContain("2");
    expect(renderToStaticMarkup(<PricingStatusBadge active />)).toContain("Active");
    expect(
      renderToStaticMarkup(
        <PriceChangePreview
          currency="AED"
          lines={[{ id: "daal", name: "Daal Channa", beforeCents: 400, afterCents: 500 }]}
        />,
      ),
    ).toContain("1 item");
  });

  it("keeps restaurant and cafe SKU hidden", () => {
    expect(isMenuSkuHidden("restaurant")).toBe(true);
    expect(isMenuSkuHidden("cafe")).toBe(true);
    expect(isMenuSkuHidden("grocery")).toBe(false);
  });
});
