import type { StockTransfer } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";

export function TransferTimeline({ transfer }: { transfer: StockTransfer }) {
  const events = [
    { id: "created", label: "Requested", at: transfer.created_at, by: transfer.requested_by_name },
    { id: "shipped", label: "Shipped", at: transfer.shipped_at, by: transfer.shipped_by_name },
    { id: "received", label: "Received", at: transfer.received_at, by: transfer.received_by_name },
  ].filter((event) => event.at);

  if (events.length === 0) return null;

  return (
    <ol className="space-y-3 border-s border-zinc-200 ps-4 dark:border-zinc-700" data-transfers="timeline">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span className="absolute -start-[1.15rem] top-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" aria-hidden="true" />
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{event.label}</p>
          <p className="text-xs text-zinc-500">{formatDateTime(event.at!)}</p>
          {event.by ? <p className="text-xs text-zinc-500">by {event.by}</p> : null}
        </li>
      ))}
    </ol>
  );
}
