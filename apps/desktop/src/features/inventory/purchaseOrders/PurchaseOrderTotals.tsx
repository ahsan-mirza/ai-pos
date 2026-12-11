import { formatMoney } from "@ai-pos/shared-types";
import { draftTotalCents } from "./purchaseOrderMetrics";

export function PurchaseOrderTotals({
  lines,
  currency,
  serverTotalCents,
}: {
  lines?: { quantity: string; cost: string }[];
  currency: string;
  serverTotalCents?: number;
}) {
  const cents = serverTotalCents ?? draftTotalCents(lines ?? []);
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/60">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Order total</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{formatMoney(cents, currency)}</p>
      <p className="mt-1 text-xs text-zinc-500">
        Sum of quantity × unit cost. Tax and line discounts are not on the purchase-order API.
      </p>
    </div>
  );
}
