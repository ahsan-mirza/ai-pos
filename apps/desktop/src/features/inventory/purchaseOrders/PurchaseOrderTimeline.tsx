import { formatDateTime } from "@ai-pos/ui";
import type { PurchaseOrder } from "../api";

export function PurchaseOrderTimeline({ order }: { order: PurchaseOrder }) {
  const events: { label: string; at: string | null | undefined; detail?: string }[] = [
    { label: "Created", at: order.created_at, detail: order.created_by_name ?? undefined },
    { label: "Ordered", at: order.ordered_at },
    ...(order.receipts ?? []).map((receipt) => ({
      label: `Receipt ${receipt.number}`,
      at: receipt.created_at,
      detail: receipt.received_by_name ?? undefined,
    })),
    { label: "Fully received", at: order.received_at },
  ].filter((event) => Boolean(event.at));

  if (events.length === 0) {
    return <p className="text-sm text-zinc-500">No timeline events yet.</p>;
  }

  return (
    <ol className="space-y-3 border-s border-zinc-200 ps-4 dark:border-zinc-700">
      {events.map((event) => (
        <li key={`${event.label}-${event.at}`} className="relative">
          <span className="absolute -start-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{event.label}</p>
          <p className="text-xs text-zinc-500">{event.at ? formatDateTime(event.at) : "—"}</p>
          {event.detail ? <p className="text-sm text-zinc-600 dark:text-zinc-300">{event.detail}</p> : null}
        </li>
      ))}
    </ol>
  );
}
