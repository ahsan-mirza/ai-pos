import { Eye } from "lucide-react";
import { PriceDisplay } from "./PriceDisplay";
import type { PortionPreviewLine } from "./portionPriceHelpers";

export function PortionPricePreview({
  lines,
  currency,
}: {
  lines: readonly PortionPreviewLine[];
  currency: string;
}) {
  return (
    <section className="rounded-2xl border border-violet-100 bg-violet-50/70 p-4 shadow-sm dark:border-violet-500/20 dark:bg-violet-950/20">
      <div className="mb-3 flex items-center gap-2">
        <Eye className="h-4 w-4 text-violet-700 dark:text-violet-300" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-violet-950 dark:text-violet-100">Price change preview</h3>
      </div>
      <ul className="max-h-[12rem] space-y-2 overflow-y-auto">
        {lines.map((line) => {
          const changed = line.afterCents != null && line.afterCents !== line.beforeCents;
          return (
            <li
              key={line.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 text-sm dark:bg-zinc-950/60"
            >
              <span className="min-w-0 truncate font-medium text-zinc-800 dark:text-zinc-100">{line.name}</span>
              <span className="inline-flex items-center gap-2 tabular-nums">
                <PriceDisplay
                  cents={line.beforeCents}
                  currency={currency}
                  className={changed ? "text-zinc-500 line-through" : "text-zinc-500"}
                />
                <span aria-hidden="true">→</span>
                <PriceDisplay cents={line.afterCents} currency={currency} className="font-semibold" />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
