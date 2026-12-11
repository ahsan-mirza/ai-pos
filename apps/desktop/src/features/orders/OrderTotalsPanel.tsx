import { formatMoney } from "@ai-pos/shared-types";

export function OrderTotalsPanel({
  openCents,
  currency,
  label = "Open to pay",
}: {
  openCents: number;
  currency: string;
  label?: string;
}) {
  return (
    <p className="flex items-baseline justify-between text-sm">
      <span className="font-semibold">{label}</span>
      <span className="text-2xl font-bold tabular-nums text-primary">{formatMoney(openCents, currency)}</span>
    </p>
  );
}
