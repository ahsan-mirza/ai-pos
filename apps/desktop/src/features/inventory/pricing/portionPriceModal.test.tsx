import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MenuPriceOption } from "@ai-pos/shared-types";
import { PortionChangeBadge } from "./PortionChangeBadge";
import { PortionChangeSummary } from "./PortionChangeSummary";
import { PortionPriceModalHeader } from "./PortionPriceModalHeader";
import { PortionPricePreview } from "./PortionPricePreview";
import { PortionProductSummary } from "./PortionProductSummary";
import type { PricingDisplayRow } from "../api";
import {
  baselinesFromOptions,
  draftsFromOptions,
  hasDirtyPortionChanges,
  movePortionDraft,
  parsePortionSaveCents,
  portionChangeStats,
  portionPreviewLines,
  stalePortionBaselines,
  validatePortionDrafts,
} from "./portionPriceHelpers";

const options: MenuPriceOption[] = [
  { id: "full", product_id: "daal", name: "Full Plate", price_cents: 600, sku: null, is_active: true, position: 0 },
  { id: "half", product_id: "daal", name: "Half Plate", price_cents: 600, sku: null, is_active: true, position: 1 },
];

const row = {
  product_id: "daal",
  sku: "MENU-001",
  name: "Daal Channa",
  brand: null,
  category: "Daal",
  category_id: "cat-daal",
  is_serialized: false,
  retail_price_cents: 600,
  min_order_quantity: 1,
  sellable_units: [],
  prices: [],
  is_active: true,
  price_options: options,
} as PricingDisplayRow;

describe("portion price helpers", () => {
  it("treats unchanged prices as not dirty", () => {
    const baselines = baselinesFromOptions(options);
    const drafts = draftsFromOptions(options);
    const lines = portionPreviewLines(drafts, baselines);
    const stats = portionChangeStats(lines);
    expect(stats.affected).toBe(0);
    expect(stats.unchanged).toBe(2);
    expect(stats.increases).toBe(0);
    expect(stats.decreases).toBe(0);
    expect(hasDirtyPortionChanges(drafts, baselines)).toBe(false);
  });

  it("counts increases and decreases from edited form state", () => {
    const baselines = baselinesFromOptions(options);
    const drafts = draftsFromOptions(options).map((draft, index) =>
      index === 0 ? { ...draft, price: "7.50" } : { ...draft, price: "4.00" },
    );
    const lines = portionPreviewLines(drafts, baselines);
    const stats = portionChangeStats(lines);
    expect(stats.increases).toBe(1);
    expect(stats.decreases).toBe(1);
    expect(stats.affected).toBe(2);
    expect(hasDirtyPortionChanges(drafts, baselines)).toBe(true);
  });

  it("rejects duplicate names and invalid prices", () => {
    const invalid = validatePortionDrafts([
      { id: "full", name: "Full Plate", price: "6.00", active: true },
      { id: "half", name: "Half Plate", price: "abc", active: true },
    ]);
    expect(invalid.byKey["1.price"]).toMatch(/two decimal/i);

    const duplicates = validatePortionDrafts([
      { id: "full", name: "Full Plate", price: "6.00", active: true },
      { id: "half", name: "full plate", price: "5.00", active: true },
    ]);
    expect(duplicates.byKey["1.name"]).toMatch(/share a name/i);
    expect(parsePortionSaveCents("6.001")).toBeNull();
    expect(parsePortionSaveCents("0")).toBeNull();
    expect(parsePortionSaveCents("6.00")).toBe(600);
  });

  it("supports reorder without inventing ids", () => {
    const drafts = draftsFromOptions(options);
    const moved = movePortionDraft(drafts, 0, 1);
    expect(moved.map((item) => item.id)).toEqual(["half", "full"]);
    expect(hasDirtyPortionChanges(moved, baselinesFromOptions(options))).toBe(true);
  });

  it("detects stale server baselines", () => {
    const baselines = baselinesFromOptions(options);
    const newer = options.map((option) =>
      option.id === "full" ? { ...option, price_cents: 700 } : option,
    );
    expect(stalePortionBaselines(baselines, newer)).toBe(true);
    expect(stalePortionBaselines(baselines, options)).toBe(false);
  });
});

describe("portion price building blocks", () => {
  it("renders header, product summary, badge, preview and change summary", () => {
    expect(
      renderToStaticMarkup(
        <PortionPriceModalHeader
          title="Edit portion prices"
          subtitle="Update the portion prices for this menu item."
          onClose={() => undefined}
        />,
      ),
    ).toContain("Edit portion prices");

    expect(renderToStaticMarkup(<PortionProductSummary row={row} />)).toContain("Daal Channa");
    expect(renderToStaticMarkup(<PortionProductSummary row={row} />)).toContain("not separate products");
    expect(renderToStaticMarkup(<PortionChangeBadge kind="unchanged" />)).toContain("No change");
    expect(renderToStaticMarkup(<PortionChangeBadge kind="increase" />)).toContain("Increase");
    expect(renderToStaticMarkup(<PortionChangeBadge kind="decrease" />)).toContain("Decrease");

    const baselines = baselinesFromOptions(options);
    const lines = portionPreviewLines(draftsFromOptions(options), baselines);
    expect(renderToStaticMarkup(<PortionPricePreview lines={lines} currency="AED" />)).toContain("Price change preview");
    expect(
      renderToStaticMarkup(<PortionChangeSummary stats={portionChangeStats(lines)} />),
    ).toContain("Change summary");
  });
});
