import { formatDateTime } from "@ai-pos/ui";
import type { VoidWasteRecord } from "./voidWasteRecords";
import { WasteStatusBadge } from "./WasteStatusBadge";
import { VoidWasteTotalsPanel } from "./VoidWasteTotalsPanel";

export function WasteItemDetails({ record, currency }: { record: VoidWasteRecord; currency: string }) {
  const movement = record.movement;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{record.reference}</h2>
        <WasteStatusBadge label="Waste" />
      </div>
      <p className="text-zinc-500 dark:text-zinc-400">{record.at ? formatDateTime(record.at) : "—"}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-zinc-700 dark:text-zinc-300">
        <span>By: {record.actor}</span>
        <span>· {record.reason}</span>
      </div>
      <div className="flex items-center gap-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-3 dark:border-zinc-800 dark:bg-zinc-950/40">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-sm font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
          {record.title.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-zinc-900 dark:text-zinc-50">{record.title}</p>
          {movement?.sku ? <p className="text-xs text-zinc-500">{movement.sku}</p> : null}
        </div>
      </div>
      <VoidWasteTotalsPanel record={record} currency={currency} />
      {movement ? (
        <dl className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="flex justify-between gap-3">
            <dt>Stock after</dt>
            <dd className="tabular-nums">{movement.quantity_after}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Movement</dt>
            <dd>{movement.movement_type}</dd>
          </div>
        </dl>
      ) : null}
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
