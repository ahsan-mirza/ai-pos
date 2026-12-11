import { formatMoney, type ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { sourceLabel } from "./replenishmentMetrics";

export function ReplenishmentReviewPanel({
  rows,
  quantities,
  currency,
  purchaseValueCents,
}: {
  rows: readonly ReplenishmentSuggestion[];
  quantities: Record<string, string>;
  currency: string;
  purchaseValueCents: number;
}) {
  return (
    <div className="space-y-3" data-replenishment="review">
      <p className="text-sm text-zinc-500">
        Accepting creates draft purchase orders and/or transfer requests. Stock rises only when those documents are
        received.
      </p>
      <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-700">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{row.product_name}</p>
              <p className="text-xs text-zinc-500">{sourceLabel(row)}</p>
            </div>
            <span className="tabular-nums font-semibold">{quantities[row.id] ?? row.suggested_qty}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Selected purchase value:{" "}
        <strong className="tabular-nums">
          {purchaseValueCents > 0 ? formatMoney(purchaseValueCents, currency) : "—"}
        </strong>
      </p>
    </div>
  );
}
