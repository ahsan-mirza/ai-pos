import { formatMoney } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { BookOpen } from "lucide-react";
import type { RecipeDetail } from "../api";
import { ingredientCount, yieldLabel } from "./recipeMetrics";

export function RecipeRowIdentity({ recipe }: { recipe: RecipeDetail }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
        <BookOpen className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{recipe.product_name}</span>
        <span className="block truncate text-[length:var(--pos-text-xs)] text-zinc-500">
          {recipe.sold_by_weight ? "Sold by weight" : "Portions"}
        </span>
      </span>
    </span>
  );
}

export function RecipeYieldCell({ recipe }: { recipe: RecipeDetail }) {
  return <span className="tabular-nums text-sm text-zinc-800 dark:text-zinc-100">{yieldLabel(recipe)}</span>;
}

export function RecipeIngredientCount({ recipe }: { recipe: RecipeDetail }) {
  const count = ingredientCount(recipe);
  return (
    <span className="tabular-nums text-sm text-zinc-800 dark:text-zinc-100">
      {count} item{count === 1 ? "" : "s"}
    </span>
  );
}

export function RecipeCostCell({
  cents,
  currency,
  estimated,
  unavailableLabel = "Unavailable",
}: {
  cents: number | null | undefined;
  currency: string;
  estimated?: boolean;
  unavailableLabel?: string;
}) {
  if (cents == null) {
    return <span className="text-sm text-zinc-400">{unavailableLabel}</span>;
  }
  return (
    <span className="tabular-nums text-sm text-zinc-800 dark:text-zinc-100">
      {formatMoney(cents, currency)}
      {estimated ? <span className="ms-1 text-xs text-amber-700 dark:text-amber-300">est.</span> : null}
    </span>
  );
}

export function RecipeUpdatedCell({ updatedAt }: { updatedAt: string | null | undefined }) {
  if (!updatedAt) return <span className="text-zinc-400">—</span>;
  return (
    <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">{formatDateTime(updatedAt)}</span>
  );
}

/** Stable export name for the component checklist. */
export function RecipeRow({ recipe }: { recipe: RecipeDetail }) {
  return <RecipeRowIdentity recipe={recipe} />;
}
