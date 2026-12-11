import { formatMoney } from "@ai-pos/shared-types";
import { effectiveListPriceCents } from "./priceListMetrics";

export function PriceListPreview({
  name,
  retailCents,
  priceCents,
  discountBps,
  currency,
}: {
  name: string;
  retailCents: number;
  priceCents: number | null;
  discountBps: number | null;
  currency: string;
}) {
  const after = effectiveListPriceCents(retailCents, priceCents, discountBps);
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <p className="font-medium text-zinc-800 dark:text-zinc-100">{name}</p>
      <p className="mt-1 tabular-nums text-zinc-600 dark:text-zinc-300">
        <span className="text-zinc-500">{formatMoney(retailCents, currency)}</span>
        <span className="mx-2 text-zinc-400">→</span>
        <span className="font-semibold text-zinc-900 dark:text-zinc-50">
          {after == null ? "—" : formatMoney(after, currency)}
        </span>
        {discountBps != null ? <span className="ml-2 text-xs text-zinc-500">{discountBps / 100}% off</span> : null}
      </p>
    </div>
  );
}
