import { formatMoney } from "@ai-pos/shared-types";
import type { RecipeDetail } from "../api";
import { marginPercent } from "./recipeMetrics";

export function RecipeCostSummary({
  preview,
  currency,
  soldByWeight,
  priceCents,
}: {
  preview: RecipeDetail | null;
  currency: string;
  soldByWeight: boolean;
  priceCents: number;
}) {
  const margin = marginPercent(preview?.margin_bps);
  const unitLabel = soldByWeight ? "per kg" : "per portion";

  return (
    <aside className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/60">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Cost {unitLabel}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
          {preview ? formatMoney(preview.unit_cost_cents, currency) : "Unavailable"}
          {preview?.cost_estimated ? (
            <span className="ms-2 text-sm font-medium text-amber-700 dark:text-amber-300">estimated</span>
          ) : null}
        </p>
      </div>
      <div>
        <p className="text-xs text-zinc-500">Batch (full yield)</p>
        <p className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">
          {preview ? formatMoney(preview.batch_cost_cents, currency) : "Unavailable"}
        </p>
      </div>
      <div>
        <p className="text-xs text-zinc-500">Sell price</p>
        <p className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">
          {formatMoney(priceCents, currency)}
          {soldByWeight ? " / kg" : ""}
        </p>
      </div>
      <div>
        <p className="text-xs text-zinc-500">Gross margin</p>
        <p className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">{margin ?? "Unavailable"}</p>
      </div>
      <p className="text-xs text-zinc-500">
        Costs come from purchase prices via the API preview. Editing a recipe never changes selling prices, VAT, or past sales.
      </p>
    </aside>
  );
}
