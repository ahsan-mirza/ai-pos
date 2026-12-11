import { Info } from "lucide-react";
import { formatMoney } from "@ai-pos/shared-types";
import { selectionSummary, toCents, type OptionDraft } from "../modifierMetrics";

export function AddonPriceSummary({
  name,
  minSelect,
  maxSelect,
  options,
  currency,
}: {
  name: string;
  minSelect: string;
  maxSelect: string;
  options: readonly OptionDraft[];
  currency: string;
}) {
  const summary = selectionSummary({
    min_select: Number(minSelect) || 0,
    max_select: Math.max(1, Number(maxSelect) || 1),
  });
  const named = options.filter((option) => option.name.trim() !== "");

  return (
    <div className="space-y-3" data-addon-modal="price-summary">
      <div className="flex gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-sm text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-semibold">Price change</span>: Add-on to the item price. Portions stay separate from
          add-ons.
        </p>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-900/60">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Live summary</p>
        <p className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-50">
          {name.trim() || "Add-on group"}
        </p>
        <p className="text-xs text-zinc-500">{summary}</p>
        {named.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {named.map((option, index) => {
              const cents = toCents(option.price) ?? 0;
              return (
                <li
                  key={option.id ?? index}
                  className="inline-flex min-h-9 items-center rounded-full border border-zinc-200 bg-white px-2.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-950"
                >
                  {option.name.trim()}
                  {option.is_default ? " · default" : ""}
                  {cents !== 0
                    ? ` · ${cents > 0 ? "+" : "−"}${formatMoney(Math.abs(cents), currency)}`
                    : ""}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-zinc-500">Add named options to preview till choices.</p>
        )}
      </div>
    </div>
  );
}
