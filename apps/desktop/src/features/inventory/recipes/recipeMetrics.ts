import { isBusinessProfile, type RecipeInput } from "@ai-pos/shared-types";
import type { RecipeDetail } from "../api";

export type RecipeCostFilter = "all" | "known" | "estimated";
export type RecipeYieldFilter = "all" | "portions" | "weight";

export interface RecipeFilters {
  cost: RecipeCostFilter;
  yield: RecipeYieldFilter;
}

export const EMPTY_RECIPE_FILTERS: RecipeFilters = {
  cost: "all",
  yield: "all",
};

export interface LineDraft {
  ingredient_id: string;
  quantity: string;
}

export function recipesApplicable(profile: string, enabled: ReadonlySet<string>): boolean {
  if (!isBusinessProfile(profile)) return false;
  if (profile !== "restaurant" && profile !== "cafe" && profile !== "quick_service") return false;
  return enabled.has("recipes");
}

export function recipesForActiveProfile(
  rows: readonly RecipeDetail[],
  profile: string,
  available: boolean,
  enabled: ReadonlySet<string>,
): RecipeDetail[] {
  if (!available || !recipesApplicable(profile, enabled)) return [];
  return [...rows];
}

export function filterRecipes(rows: readonly RecipeDetail[], query: string, filters: RecipeFilters): RecipeDetail[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((recipe) => {
    if (filters.yield === "portions" && recipe.sold_by_weight) return false;
    if (filters.yield === "weight" && !recipe.sold_by_weight) return false;
    if (filters.cost === "estimated" && !recipe.cost_estimated) return false;
    if (filters.cost === "known" && recipe.cost_estimated) return false;
    if (!needle) return true;
    const ingredients = recipe.lines.map((line) => line.ingredient_name).join(" ");
    return `${recipe.product_name} ${ingredients}`.toLowerCase().includes(needle);
  });
}

export function ingredientCount(recipe: RecipeDetail): number {
  return recipe.lines.length;
}

export function yieldLabel(recipe: Pick<RecipeDetail, "yield_quantity" | "sold_by_weight">): string {
  const qty = recipe.yield_quantity ?? 1;
  if (recipe.sold_by_weight) return `${qty} g`;
  return qty === 1 ? "1 portion" : `${qty} portions`;
}

export function yieldFieldLabel(soldByWeight: boolean): string {
  return soldByWeight ? "Makes (grams)" : "Makes (portions)";
}

export function quantityUnitLabel(soldByWeight: boolean): string {
  return soldByWeight ? "g" : "pcs";
}

export function recipePageCopy(profile: string): {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
} {
  if (profile === "quick_service") {
    return {
      title: "Recipes",
      subtitle: "Ingredient bills for made-to-order menu items so the till deducts stock on sale.",
      searchPlaceholder: "Search recipes by dish or ingredient…",
    };
  }
  if (profile === "cafe") {
    return {
      title: "Recipes",
      subtitle: "Drink and food recipes with ingredient quantities for cafe menu items.",
      searchPlaceholder: "Search recipes by dish or ingredient…",
    };
  }
  return {
    title: "Recipes",
    subtitle: "Manage recipes and ingredient requirements for menu items.",
    searchPlaceholder: "Search recipes by dish or ingredient…",
  };
}

export function emptyLineDraft(): LineDraft {
  return { ingredient_id: "", quantity: "" };
}

export function draftsFromRecipe(recipe: RecipeDetail | null): LineDraft[] {
  if (!recipe?.lines.length) return [emptyLineDraft()];
  return recipe.lines.map((line) => ({
    ingredient_id: line.ingredient_id,
    quantity: String(line.quantity),
  }));
}

export function validateRecipeDraft(input: {
  yieldQuantity: string;
  lines: readonly LineDraft[];
}): string | null {
  const yieldValue = Number(input.yieldQuantity);
  if (!Number.isInteger(yieldValue) || yieldValue < 1) return "Yield must be a whole number of at least 1.";
  const filled = input.lines.filter((line) => line.ingredient_id !== "");
  if (filled.length === 0) return "Add at least one ingredient.";
  if (filled.length > 60) return "A recipe can have at most 60 ingredients.";
  const seen = new Set<string>();
  for (const line of filled) {
    if (seen.has(line.ingredient_id)) return "Each ingredient can appear only once.";
    seen.add(line.ingredient_id);
    const qty = Number(line.quantity);
    if (!Number.isInteger(qty) || qty < 1) return "Every ingredient quantity must be a whole number of at least 1.";
  }
  return null;
}

export function buildRecipeInput(input: {
  yieldQuantity: string;
  notes: string;
  lines: readonly LineDraft[];
}): RecipeInput | null {
  if (validateRecipeDraft(input) !== null) return null;
  return {
    yield_quantity: Number(input.yieldQuantity),
    notes: input.notes.trim() || null,
    lines: input.lines
      .filter((line) => line.ingredient_id !== "")
      .map((line) => ({ ingredient_id: line.ingredient_id, quantity: Number(line.quantity) })),
  };
}

export function marginPercent(bps: number | null | undefined): string | null {
  if (bps == null) return null;
  return `${(bps / 100).toFixed(1)}%`;
}

/** Cost display: never show estimated/missing as a confident zero. */
export function costDisplayCents(recipe: Pick<RecipeDetail, "unit_cost_cents" | "cost_estimated" | "batch_cost_cents">): {
  unit: number | null;
  batch: number | null;
  estimated: boolean;
} {
  const estimated = Boolean(recipe.cost_estimated);
  return {
    unit: recipe.unit_cost_cents == null ? null : recipe.unit_cost_cents,
    batch: recipe.batch_cost_cents == null ? null : recipe.batch_cost_cents,
    estimated,
  };
}
