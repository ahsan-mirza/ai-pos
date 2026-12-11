import { ArrowDown, ArrowUp } from "lucide-react";
import { adjustmentDirection } from "./adjustmentMetrics";

export function AdjustmentDirectionBadge({ quantity }: { quantity: number }) {
  const direction = adjustmentDirection(quantity);
  if (direction === "increase") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
        <ArrowUp className="h-3 w-3" aria-hidden="true" />
        Increase
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold text-red-800 dark:bg-red-500/15 dark:text-red-200">
      <ArrowDown className="h-3 w-3" aria-hidden="true" />
      Decrease
    </span>
  );
}
