import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RecipeDetail } from "../api";
import { RecipeConfigurationPanel } from "../menuItems/RecipeConfigurationPanel";
import { RecipesPageHeader } from "./RecipesPageHeader";
import { RecipeRowIdentity, RecipeYieldCell } from "./RecipeRow";
import { RecipeStatusBadge } from "./RecipeStatusBadge";
import {
  EMPTY_RECIPE_FILTERS,
  filterRecipes,
  ingredientCount,
  recipePageCopy,
  recipesApplicable,
  recipesForActiveProfile,
  validateRecipeDraft,
  yieldLabel,
} from "./recipeMetrics";

const burger: RecipeDetail = {
  product_id: "dish-burger",
  product_name: "Classic Burger",
  price_cents: 2800,
  sold_by_weight: false,
  yield_quantity: 1,
  notes: null,
  lines: [
    {
      ingredient_id: "ing-bun",
      ingredient_name: "Bun",
      sku: "BUN",
      quantity: 1,
      sold_by_weight: false,
      unit_cost_cents: 40,
      cost_cents: 40,
      cost_estimated: false,
    },
    {
      ingredient_id: "ing-patty",
      ingredient_name: "Patty",
      sku: "PAT",
      quantity: 1,
      sold_by_weight: false,
      unit_cost_cents: 300,
      cost_cents: 300,
      cost_estimated: false,
    },
  ],
  batch_cost_cents: 340,
  unit_cost_cents: 340,
  margin_bps: 7500,
  cost_estimated: false,
  updated_at: "2026-01-20T10:24:00Z",
};

const soup: RecipeDetail = {
  product_id: "dish-soup",
  product_name: "Tomato Soup",
  price_cents: 1500,
  sold_by_weight: true,
  yield_quantity: 1000,
  notes: "Simmer gently",
  lines: [
    {
      ingredient_id: "ing-tom",
      ingredient_name: "Tomato",
      quantity: 800,
      sold_by_weight: true,
      unit_cost_cents: 500,
      cost_cents: 400,
      cost_estimated: true,
    },
  ],
  batch_cost_cents: 400,
  unit_cost_cents: 400,
  margin_bps: 5000,
  cost_estimated: true,
  updated_at: null,
};

describe("recipe profile scoping", () => {
  it("fails closed when the profile is unavailable or recipes are not applicable", () => {
    const caps = new Set(["recipes"]);
    expect(recipesForActiveProfile([burger], "restaurant", false, caps)).toEqual([]);
    expect(recipesApplicable("grocery", caps)).toBe(false);
    expect(recipesApplicable("electronics_wholesale", caps)).toBe(false);
    expect(recipesApplicable("not-a-profile", caps)).toBe(false);
    expect(recipesForActiveProfile([burger], "grocery", true, caps)).toEqual([]);
  });

  it("requires recipes capability on food profiles", () => {
    expect(recipesApplicable("restaurant", new Set())).toBe(false);
    expect(recipesApplicable("cafe", new Set(["recipes"]))).toBe(true);
    expect(recipesApplicable("quick_service", new Set(["recipes"]))).toBe(true);
    expect(recipesForActiveProfile([burger, soup], "restaurant", true, new Set(["recipes"]))).toHaveLength(2);
  });
});

describe("recipe filters and metrics", () => {
  it("filters by search, yield and cost quality", () => {
    expect(yieldLabel(burger)).toBe("1 portion");
    expect(yieldLabel(soup)).toBe("1000 g");
    expect(ingredientCount(burger)).toBe(2);
    expect(filterRecipes([burger, soup], "burger", EMPTY_RECIPE_FILTERS).map((row) => row.product_id)).toEqual([
      "dish-burger",
    ]);
    expect(filterRecipes([burger, soup], "", { ...EMPTY_RECIPE_FILTERS, yield: "weight" }).map((row) => row.product_id)).toEqual([
      "dish-soup",
    ]);
    expect(filterRecipes([burger, soup], "", { ...EMPTY_RECIPE_FILTERS, cost: "estimated" }).map((row) => row.product_id)).toEqual([
      "dish-soup",
    ]);
    expect(filterRecipes([burger, soup], "", { ...EMPTY_RECIPE_FILTERS, cost: "known" }).map((row) => row.product_id)).toEqual([
      "dish-burger",
    ]);
  });

  it("validates drafts and uses profile-aware copy", () => {
    expect(validateRecipeDraft({ yieldQuantity: "0", lines: [{ ingredient_id: "a", quantity: "1" }] })).toMatch(/yield/i);
    expect(validateRecipeDraft({ yieldQuantity: "1", lines: [{ ingredient_id: "", quantity: "" }] })).toMatch(/ingredient/i);
    expect(
      validateRecipeDraft({
        yieldQuantity: "1",
        lines: [
          { ingredient_id: "a", quantity: "1" },
          { ingredient_id: "a", quantity: "2" },
        ],
      }),
    ).toMatch(/only once/i);
    expect(recipePageCopy("cafe").subtitle).toMatch(/drink/i);
    expect(recipePageCopy("quick_service").subtitle).toMatch(/made-to-order/i);
  });
});

describe("recipe building blocks", () => {
  it("renders header, identity, yield and status badge", () => {
    expect(
      renderToStaticMarkup(
        <RecipesPageHeader
          title="Recipes"
          subtitle="Manage recipes and ingredient requirements for menu items."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Recipe");
    expect(renderToStaticMarkup(<RecipeRowIdentity recipe={burger} />)).toContain("Classic Burger");
    expect(renderToStaticMarkup(<RecipeYieldCell recipe={burger} />)).toContain("1 portion");
    expect(renderToStaticMarkup(<RecipeStatusBadge active />)).toContain("Active");
  });

  it("shows the ingredient requirement without a till toggle", () => {
    const html = renderToStaticMarkup(<RecipeConfigurationPanel sellWithoutRecipe />);
    expect(html).toContain("Prepared item — no recipe consumption");
    expect(html).toContain("This register cannot change it.");
    expect(html).not.toContain('role="switch"');
    expect(html).not.toContain("Sell without recipe / ingredient consumption");
  });
});
