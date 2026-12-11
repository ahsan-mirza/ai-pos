import { activePriceOptions, isMenuSkuHidden } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ProductRow } from "../api";
import { MenuAvailabilitySwitch } from "./MenuAvailabilitySwitch";
import { MenuItemMetricCard } from "./MenuItemMetricCard";
import { MenuItemStatusBadge } from "./MenuItemStatusBadge";
import { MenuItemsPageHeader } from "./MenuItemsPageHeader";
import { MenuItemCategoryBadge, MenuItemPortionBadge, MenuItemRecipeMark, MenuItemRowIdentity } from "./MenuItemRow";
import {
  EMPTY_MENU_ITEM_FILTERS,
  filterMenuItems,
  menuItemMetrics,
  portionCount,
} from "./menuItemMetrics";
import { menuItemTableFilters } from "./MenuItemFilterDrawer";
import { Package } from "lucide-react";

const daal = {
  id: "daal",
  sku: "MENU-001",
  name: "Daal Channa",
  price_cents: 500,
  currency: "AED",
  is_active: true,
  category: "Daal",
  has_recipe: true,
  price_options: [
    { id: "half", product_id: "daal", name: "Half", price_cents: 500, sku: null, is_active: true, position: 0 },
    { id: "full", product_id: "daal", name: "Full", price_cents: 600, sku: null, is_active: true, position: 1 },
  ],
} as ProductRow;

const fries = {
  id: "fries",
  sku: "MENU-003",
  name: "French Fries",
  price_cents: 800,
  is_active: false,
  category: "Sides",
  has_recipe: false,
} as ProductRow;

describe("menu item metrics", () => {
  it("counts only values present on loaded rows", () => {
    const metrics = menuItemMetrics([daal, fries]);
    expect(metrics).toEqual({ total: 2, active: 1, inactive: 1, withRecipe: 1, withPortions: 1 });
  });

  it("treats a single-price item as one portion", () => {
    expect(portionCount(fries)).toBe(1);
    expect(portionCount(daal)).toBe(2);
    expect(activePriceOptions(daal.price_options).map((option) => option.name)).toEqual(["Half", "Full"]);
  });
});

describe("menu item filters", () => {
  it("filters by status, recipe, portions and availability without inventing rows", () => {
    const inactive = filterMenuItems([daal, fries], { ...EMPTY_MENU_ITEM_FILTERS, activity: "inactive" });
    expect(inactive.map((row) => row.id)).toEqual(["fries"]);
    const withRecipe = filterMenuItems([daal, fries], { ...EMPTY_MENU_ITEM_FILTERS, recipe: "with" });
    expect(withRecipe.map((row) => row.id)).toEqual(["daal"]);
    const portions = filterMenuItems([daal, fries], { ...EMPTY_MENU_ITEM_FILTERS, portion: "portions" });
    expect(portions.map((row) => row.id)).toEqual(["daal"]);
  });

  it("builds filter drawer descriptors for category, status, recipe and availability", () => {
    const filters = menuItemTableFilters(
      EMPTY_MENU_ITEM_FILTERS,
      ["Daal", "Sides"],
      { showRecipe: true, showPortions: true },
      () => undefined,
    );
    expect(filters.map((filter) => filter.id)).toEqual(["category", "activity", "availability", "portion", "recipe"]);
  });
});

describe("menu item building blocks", () => {
  it("renders the page header with branch and View on POS", () => {
    const html = renderToStaticMarkup(
      <MenuItemsPageHeader
        title="Menu Items"
        subtitle="Manage menu products, prices, recipes and availability."
        branchLabel="bayrut · Cafe"
        onViewPos={() => undefined}
      />,
    );
    expect(html).toContain("Menu Items");
    expect(html).toContain("bayrut · Cafe");
    expect(html).toContain("View on POS");
  });

  it("renders metric cards from provided values only", () => {
    const html = renderToStaticMarkup(<MenuItemMetricCard label="Total items" value={86} icon={Package} />);
    expect(html).toContain("Total items");
    expect(html).toContain("86");
  });

  it("shows active and inactive status badges", () => {
    expect(renderToStaticMarkup(<MenuItemStatusBadge active />)).toContain("Active");
    expect(renderToStaticMarkup(<MenuItemStatusBadge active={false} />)).toContain("Inactive");
  });

  it("renders row identity, category, portions and recipe marks", () => {
    expect(renderToStaticMarkup(<MenuItemRowIdentity product={daal} />)).toContain("Daal Channa");
    expect(renderToStaticMarkup(<MenuItemCategoryBadge category="Burgers" />)).toContain("Burgers");
    expect(renderToStaticMarkup(<MenuItemPortionBadge count={3} />)).toContain("3");
    expect(renderToStaticMarkup(<MenuItemRecipeMark hasRecipe />)).toContain("Yes");
    expect(renderToStaticMarkup(<MenuItemRecipeMark hasRecipe={false} />)).toContain("No");
  });

  it("exposes an availability switch with saving state", () => {
    const html = renderToStaticMarkup(
      <MenuAvailabilitySwitch checked label="Availability for Daal" state="saving" onChange={() => undefined} />,
    );
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("aria-busy");
  });

  it("keeps restaurant and cafe SKU hidden while other profiles retain SKU", () => {
    expect(isMenuSkuHidden("restaurant")).toBe(true);
    expect(isMenuSkuHidden("cafe")).toBe(true);
    expect(isMenuSkuHidden("quick_service")).toBe(false);
    expect(isMenuSkuHidden("grocery")).toBe(false);
  });
});
