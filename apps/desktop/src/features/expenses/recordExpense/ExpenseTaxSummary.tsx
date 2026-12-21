import { formatMoney } from "@ai-pos/shared-types";
import { Calculator } from "lucide-react";

export function ExpenseTaxSummary({
  currency,
  vatCents,
  recoverable,
  available,
}: {
  currency: string;
  vatCents: number | null;
  recoverable: boolean;
  /** False when amount is incomplete — show unavailable instead of inventing zero. */
  available: boolean;
}) {
  return (
    <div
      className="flex min-h-11 items-center gap-3 rounded-xl border border-primary/20 bg-primary/[0.07] px-3 py-2.5 dark:bg-primary/10"
      data-expense-modal="tax-summary"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
        <Calculator className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500">VAT Amount</p>
        <p className="text-sm font-bold tabular-nums text-primary">
          {available && vatCents !== null ? formatMoney(vatCents, currency) : "Unavailable"}
        </p>
        {available && recoverable && vatCents !== null && vatCents > 0 ? (
          <p className="text-[0.6875rem] text-zinc-500">Recoverable with a valid tax invoice</p>
        ) : null}
      </div>
    </div>
  );
}
