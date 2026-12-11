import { formatMoney } from "@ai-pos/shared-types";
import { Plus, Trash2 } from "lucide-react";
import type { ProductRow } from "../api";
import type { RecipeDetail } from "../api";
import { QuietButton } from "../ui";
import { IngredientSelector } from "./IngredientSelector";
import { RecipeQuantityControl } from "./RecipeQuantityControl";
import { emptyLineDraft, type LineDraft } from "./recipeMetrics";

export function RecipeIngredientEditor({
  lines,
  ingredients,
  preview,
  currency,
  onChange,
}: {
  lines: LineDraft[];
  ingredients: readonly ProductRow[];
  preview: RecipeDetail | null;
  currency: string;
  onChange: (next: LineDraft[]) => void;
}) {
  const byId = new Map(ingredients.map((item) => [item.id, item]));

  function update(index: number, patch: Partial<LineDraft>) {
    onChange(lines.map((line, at) => (at === index ? { ...line, ...patch } : line)));
  }

  function selectedElsewhere(index: number): Set<string> {
    return new Set(lines.filter((_, at) => at !== index).map((line) => line.ingredient_id).filter(Boolean));
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Ingredients</h3>
      {lines.map((line, index) => {
        const ingredient = byId.get(line.ingredient_id);
        const costed = preview?.lines.find((item) => item.ingredient_id === line.ingredient_id);
        return (
          <div
            key={`${line.ingredient_id || "new"}-${index}`}
            className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <IngredientSelector
                value={line.ingredient_id}
                ingredients={ingredients}
                excludeIds={selectedElsewhere(index)}
                onChange={(ingredientId) => update(index, { ingredient_id: ingredientId })}
              />
              <RecipeQuantityControl
                value={line.quantity}
                soldByWeight={Boolean(ingredient?.sold_by_weight)}
                onChange={(quantity) => update(index, { quantity })}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm tabular-nums text-zinc-600 dark:text-zinc-300">
                {costed
                  ? costed.cost_estimated
                    ? "Cost unavailable"
                    : formatMoney(costed.cost_cents, currency)
                  : "—"}
              </span>
              <QuietButton onClick={() => onChange(lines.filter((_, at) => at !== index))} disabled={lines.length <= 1}>
                <span className="inline-flex items-center gap-1.5">
                  <Trash2 size={14} aria-hidden="true" />
                  Remove
                </span>
              </QuietButton>
            </div>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => onChange([...lines, emptyLineDraft()])}
        disabled={lines.length >= 60}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-orange-700 disabled:opacity-40 dark:text-orange-300"
      >
        <Plus size={15} aria-hidden="true" />
        Add ingredient
      </button>
    </div>
  );
}
