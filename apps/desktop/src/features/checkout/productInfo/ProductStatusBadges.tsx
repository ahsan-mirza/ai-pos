import { CheckCircle2, CircleOff, Layers } from "lucide-react";
import type { StockTone } from "../catalogCard";
import { TONE_LABEL } from "./productInfoLabels";

export function ProductStatusBadges({
  active,
  tone,
  showTone = true,
  stale = false,
}: {
  active: boolean;
  tone: StockTone;
  showTone?: boolean;
  stale?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-product-info="status-badges">
      <span
        className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[0.6875rem] font-semibold ${
          active
            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            : "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
        }`}
      >
        {active ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <CircleOff className="h-3.5 w-3.5" aria-hidden="true" />}
        {active ? "Active" : "Inactive"}
      </span>
      {showTone ? (
        <span className="inline-flex h-7 items-center gap-1 rounded-full bg-zinc-100 px-2.5 text-[0.6875rem] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          {TONE_LABEL[tone]}
        </span>
      ) : null}
      {stale && showTone ? <span className="text-[0.6875rem] text-amber-700 dark:text-amber-300">Last synchronized stock</span> : null}
    </div>
  );
}
