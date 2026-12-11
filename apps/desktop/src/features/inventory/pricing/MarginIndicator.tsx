import { marginPercent } from "./pricingMetrics";

export function MarginIndicator({
  priceCents,
  costCents,
}: {
  priceCents: number;
  costCents: number | null | undefined;
}) {
  const margin = marginPercent(priceCents, costCents);
  if (margin === null) return <span className="text-zinc-400">—</span>;
  const positive = margin >= 0;
  return (
    <span
      className={`inline-flex rounded-full px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold tabular-nums ${
        positive
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
      }`}
    >
      {margin.toFixed(1)}%
    </span>
  );
}
