import { formatMoney } from "@ai-pos/shared-types";

export function PriceSummary({
  id,
  unitCents,
  quantity,
  totalCents,
  currency,
}: {
  id: string;
  unitCents: number | null;
  quantity: number | null;
  totalCents: number | null;
  currency: string;
}) {
  return (
    <dl
      id={id}
      aria-live="polite"
      className="space-y-[0.625rem] rounded-[var(--pos-radius-xl)] bg-primary/10 px-[var(--pos-space-4)] py-[var(--pos-space-3)] text-[length:var(--pos-text-base)] text-charcoal dark:bg-primary/15 dark:text-zinc-100"
    >
      <div className="flex justify-between gap-[var(--pos-space-3)]">
        <dt className="text-zinc-600 dark:text-zinc-300">Unit price</dt>
        <dd className="tabular-nums font-medium">{unitCents === null ? "—" : formatMoney(unitCents, currency)}</dd>
      </div>
      <div className="flex justify-between gap-[var(--pos-space-3)]">
        <dt className="text-zinc-600 dark:text-zinc-300">Quantity</dt>
        <dd className="tabular-nums font-medium">{quantity ?? "—"}</dd>
      </div>
      <div className="flex justify-between gap-[var(--pos-space-3)] border-t border-primary/20 pt-[0.625rem] text-[length:var(--pos-text-md)] font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums text-[length:var(--pos-text-lg)]">{totalCents === null ? "—" : formatMoney(totalCents, currency)}</dd>
      </div>
    </dl>
  );
}
