import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";

/** On-hand and on-order from the run snapshot. Reserved is not on SuggestionOut. */
export function StockQuantityCell({ row }: { row: ReplenishmentSuggestion }) {
  return (
    <div className="text-end text-sm tabular-nums" data-replenishment="stock-qty">
      <p className="font-medium text-zinc-900 dark:text-zinc-50">{row.on_hand}</p>
      {row.on_order > 0 ? <p className="text-xs text-zinc-500">On order {row.on_order}</p> : null}
    </div>
  );
}
