import { formatMoney } from "@ai-pos/shared-types";
import type { VoidWasteRecord } from "./voidWasteRecords";

export function VoidWasteTotalsPanel({ record, currency }: { record: VoidWasteRecord; currency: string }) {
  const money = (cents: number) => formatMoney(cents, currency);
  if (record.kind === "void") {
    return (
      <dl className="mt-4 space-y-2.5 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
        <Row label="Scope" value={record.full ? "Full order" : "Partial"} />
        <div className="flex items-baseline justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <dt className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Voided Value</dt>
          <dd className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-300">
            {record.valueCents == null ? "—" : money(record.valueCents)}
          </dd>
        </div>
      </dl>
    );
  }
  return (
    <dl className="mt-4 space-y-2.5 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
      <Row label="Quantity" value={record.quantity == null ? "—" : String(record.quantity)} />
      <div className="flex items-baseline justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <dt className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Recorded Value</dt>
        <dd className="text-xl font-bold tabular-nums text-orange-700 dark:text-orange-200">
          {record.valueCents == null ? "Not on ledger" : money(record.valueCents)}
        </dd>
      </div>
    </dl>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-sm text-zinc-700 dark:text-zinc-300">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
