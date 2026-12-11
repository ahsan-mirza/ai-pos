import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReplenishmentItemCell } from "./ReplenishmentItemCell";
import { ReplenishmentPageHeader } from "./ReplenishmentPageHeader";
import { ReplenishmentStatusBadge } from "./ReplenishmentStatusBadge";
import { SuggestedQuantityCell } from "./SuggestedQuantityCell";
import {
  EMPTY_REPLENISHMENT_FILTERS,
  filterSuggestions,
  needQuantity,
  replenishmentApplicable,
  replenishmentForActiveProfile,
  replenishmentPageCopy,
  selectedPurchaseValueCents,
  suggestionStatusLabel,
} from "./replenishmentMetrics";

const pending: ReplenishmentSuggestion = {
  id: "s1",
  product_id: "p1",
  product_name: "Fresh Milk 1L",
  sku: "MLK-1",
  source: "PURCHASE",
  supplier_id: "sup1",
  supplier_name: "Dairy Co",
  from_store_code: null,
  on_hand: 8,
  on_order: 0,
  daily_rate: 2,
  lead_time_days: 3,
  forecast_units: 14,
  safety_stock: 6,
  suggested_qty: 40,
  unit_cost_cents: 250,
  seasonal_note: null,
  status: "PENDING",
  purchase_order_id: null,
  transfer_id: null,
};

const low: ReplenishmentSuggestion = { ...pending, id: "s2", on_hand: 0, product_name: "Brown Bread" };

describe("replenishment profile scoping", () => {
  it("fails closed for unavailable or pharmacy", () => {
    expect(replenishmentForActiveProfile([pending], "grocery", false)).toEqual([]);
    expect(replenishmentApplicable("pharmacy")).toBe(false);
    expect(replenishmentForActiveProfile([pending], "pharmacy", true)).toEqual([]);
    expect(replenishmentApplicable("grocery")).toBe(true);
  });
});

describe("replenishment filters and metrics", () => {
  it("filters, labels and values", () => {
    expect(filterSuggestions([pending, low], "milk", EMPTY_REPLENISHMENT_FILTERS).map((row) => row.id)).toEqual(["s1"]);
    expect(filterSuggestions([pending], "", { ...EMPTY_REPLENISHMENT_FILTERS, status: "ACCEPTED" })).toHaveLength(0);
    expect(needQuantity(pending)).toBe(20);
    expect(suggestionStatusLabel(pending)).toBe("Suggested");
    expect(suggestionStatusLabel(low)).toBe("Low stock");
    expect(selectedPurchaseValueCents([pending], new Set(["s1"]), { s1: "40" })).toBe(10_000);
    expect(replenishmentPageCopy("cafe", true).itemLabel).toBe("Ingredient");
  });
});

describe("replenishment building blocks", () => {
  it("renders header, item, badge and suggested qty", () => {
    expect(
      renderToStaticMarkup(
        <ReplenishmentPageHeader
          title="Replenishment"
          subtitle="Suggestions"
          canManage
          online
          onCreate={() => undefined}
          onSettings={() => undefined}
        />,
      ),
    ).toContain("Create Replenishment");
    expect(renderToStaticMarkup(<ReplenishmentItemCell row={pending} />)).toContain("Fresh Milk 1L");
    expect(renderToStaticMarkup(<ReplenishmentStatusBadge row={low} />)).toContain("Low stock");
    expect(renderToStaticMarkup(<SuggestedQuantityCell row={pending} />)).toContain("40");
  });
});
