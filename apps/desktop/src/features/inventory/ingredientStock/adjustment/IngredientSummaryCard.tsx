import { Calendar } from "lucide-react";
import type { StockRow } from "@ai-pos/shared-types";
import { formatStockQty, stockUnit } from "./stockAdjustmentMath";

export function IngredientSummaryCard({
  row,
  label = "Ingredient",
}: {
  row: StockRow;
  label?: string;
}) {
  const unit = stockUnit(row);
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-200 dark:bg-zinc-800">
        {row.thumb_url ? (
          <img src={row.thumb_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="text-xs font-semibold text-zinc-500">{row.name.slice(0, 2).toUpperCase()}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-zinc-900 dark:text-zinc-50">{row.name}</p>
        <span className="mt-1 inline-flex h-7 items-center gap-1 rounded-full bg-white px-2 text-xs font-medium text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-950 dark:text-zinc-300 dark:ring-zinc-700">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
      </div>
      <div className="shrink-0 text-end">
        <p className="text-xs font-medium text-zinc-500">Current Stock</p>
        <p className="text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
          {formatStockQty(row.quantity_on_hand, unit)}
        </p>
        {row.quantity_reserved > 0 ? (
          <p className="text-[0.6875rem] text-zinc-500">{row.quantity_reserved} reserved</p>
        ) : null}
      </div>
    </div>
  );
}
