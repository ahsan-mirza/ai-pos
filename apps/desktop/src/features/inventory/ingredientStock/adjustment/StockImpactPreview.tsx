import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { formatStockQty } from "./stockAdjustmentMath";

export function StockImpactPreview({
  current,
  change,
  after,
  unit,
}: {
  current: number;
  change: number;
  after: number;
  unit: string;
}) {
  const removing = change < 0;
  const Icon = removing ? ArrowDownRight : ArrowUpRight;
  return (
    <div
      className={`rounded-2xl border px-4 py-3 ${
        removing
          ? "border-violet-200 bg-violet-50 dark:border-violet-500/30 dark:bg-violet-500/10"
          : "border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10"
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${removing ? "text-primary" : "text-emerald-600"}`} aria-hidden="true" />
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Stock impact</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-600 dark:text-zinc-300">
          Current stock: <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{formatStockQty(current, unit)}</span>
        </span>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
            removing ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
          }`}
        >
          {change > 0 ? "+" : "−"} {formatStockQty(Math.abs(change), unit)}
        </span>
        <ArrowRight className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        <span className="text-zinc-600 dark:text-zinc-300">
          New stock: <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{formatStockQty(after, unit)}</span>
        </span>
      </div>
    </div>
  );
}
