import type { KitchenTicket } from "@ai-pos/shared-types";
import { formatClock } from "./helpers";

export function KitchenActivityTimeline({ ticket }: { ticket: KitchenTicket }) {
  const events = [
    { id: "fired", label: "Received by kitchen", at: ticket.fired_at },
    { id: "started", label: "Preparation started", at: ticket.started_at },
    { id: "ready", label: "Marked ready", at: ticket.ready_at },
    { id: "bumped", label: "Completed", at: ticket.bumped_at },
    ...ticket.items
      .filter((item) => item.ready_at)
      .map((item) => ({ id: `item-${item.id}`, label: `${item.product_name} ready`, at: item.ready_at })),
  ].filter((event): event is { id: string; label: string; at: string } => Boolean(event.at));

  events.sort((a, b) => a.at.localeCompare(b.at));

  if (events.length === 0) {
    return <p className="text-sm text-zinc-500">No preparation events yet.</p>;
  }

  return (
    <ol className="space-y-2 border-s border-zinc-200 ps-4 dark:border-zinc-700" data-kds="activity-timeline">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span className="absolute -start-[1.15rem] top-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" aria-hidden="true" />
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{event.label}</p>
          <p className="text-xs text-zinc-500">{formatClock(event.at)}</p>
        </li>
      ))}
    </ol>
  );
}
