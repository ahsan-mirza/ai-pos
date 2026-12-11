import { formatMoney } from "@ai-pos/shared-types";

export function PriceDisplay({
  cents,
  currency,
  className = "",
}: {
  cents: number | null | undefined;
  currency: string;
  className?: string;
}) {
  if (cents == null || !Number.isFinite(cents)) {
    return <span className={`tabular-nums text-zinc-400 ${className}`}>—</span>;
  }
  return <span className={`tabular-nums ${className}`}>{formatMoney(cents, currency)}</span>;
}
