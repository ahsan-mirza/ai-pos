import { formatDateTime } from "@ai-pos/ui";
import type { VoidWasteRecord } from "./voidWasteRecords";
import { VoidStatusBadge } from "./VoidStatusBadge";
import { VoidWasteTotalsPanel } from "./VoidWasteTotalsPanel";

export function VoidOrderDetails({ record, currency }: { record: VoidWasteRecord; currency: string }) {
  const row = record.voidRow;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{record.reference}</h2>
        <VoidStatusBadge label={record.full ? "Voided" : "Partial void"} />
      </div>
      <p className="text-zinc-500 dark:text-zinc-400">{record.at ? formatDateTime(record.at) : "—"}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-zinc-700 dark:text-zinc-300">
        <span>By: {record.actor}</span>
        {record.orderType ? <span>· {record.orderType}</span> : null}
        <span>· {record.reason}</span>
      </div>
      <p className="rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-300">
        {record.title}
        {row?.note ? <span className="mt-1 block text-xs text-zinc-500">{row.note}</span> : null}
      </p>
      <VoidWasteTotalsPanel record={record} currency={currency} />
      {record.note ? (
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Notes</h3>
          <p className="mt-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            {record.note}
          </p>
        </div>
      ) : null}
    </div>
  );
}
