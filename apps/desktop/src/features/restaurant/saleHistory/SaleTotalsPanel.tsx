import { formatMoney } from "@ai-pos/shared-types";
import { methodLabel, savedVatLabel, type Bill } from "../billHistory";

export function SaleTotalsPanel({ bill }: { bill: Bill }) {
  const money = (cents: number) => formatMoney(cents, bill.currency);
  return (
    <dl className="mt-4 space-y-2.5 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
      <Row label="Subtotal" value={money(bill.subtotalCents)} />
      <Row
        label="Discount"
        value={bill.discountCents > 0 ? `− ${money(bill.discountCents)}` : `− ${money(0)}`}
        muted={bill.discountCents <= 0}
      />
      <Row label={savedVatLabel(bill.subtotalCents, bill.taxCents)} value={money(bill.taxCents)} />
      <div className="flex items-baseline justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <dt className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Total Paid</dt>
        <dd className="text-2xl font-bold tabular-nums text-primary">{money(bill.totalCents)}</dd>
      </div>
      {bill.tenders
        .filter((tender) => tender.method !== "on_account")
        .map((tender, index) => (
          <Row key={`${tender.method}-${index}`} label={`Paid (${methodLabel(tender.method)})`} value={money(tender.amountCents)} />
        ))}
      {bill.tenders.every((tender) => tender.method === "on_account") && bill.paidCents > 0 ? (
        <Row label="Paid" value={money(bill.paidCents)} />
      ) : null}
      {bill.onAccountCents > 0 ? <Row label="On account" value={money(bill.onAccountCents)} /> : null}
      {bill.dueCents > 0 ? <Row label="Due" value={money(bill.dueCents)} strong /> : null}
    </dl>
  );
}

function Row({
  label,
  value,
  strong = false,
  muted = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-3 text-sm ${strong ? "font-semibold" : ""} ${
        muted ? "text-zinc-400 dark:text-zinc-500" : "text-zinc-700 dark:text-zinc-300"
      }`}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
