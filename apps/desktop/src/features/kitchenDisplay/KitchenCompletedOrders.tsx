import type { KitchenTicket } from "@ai-pos/shared-types";
import { Check } from "lucide-react";
import { completeStatusLabel, formatClock } from "./helpers";

/** Compact completed-ticket history for the Completed column. */
export function KitchenCompletedOrders({
  tickets,
  onSelect,
  onRecall,
  canOperate,
}: {
  tickets: KitchenTicket[];
  onSelect?: (ticket: KitchenTicket) => void;
  onRecall?: (ticket: KitchenTicket) => void;
  canOperate?: boolean;
}) {
  return (
    <ul className="space-y-2" data-kds="completed-orders">
      {tickets.map((ticket) => {
        const items = ticket.items.filter((item) => !item.voided_at).length;
        return (
          <li key={ticket.id}>
            <button
              type="button"
              onClick={() => onSelect?.(ticket)}
              className="flex w-full items-start justify-between gap-2 rounded-2xl border border-zinc-200 bg-white p-3 text-start shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <div className="min-w-0">
                <p className="font-bold text-zinc-900 dark:text-zinc-50">#{ticket.number}</p>
                <p className="truncate text-xs text-zinc-500">
                  {ticket.label} · {formatClock(ticket.bumped_at)} · {items} items
                </p>
                {canOperate && onRecall ? (
                  <span
                    role="link"
                    tabIndex={0}
                    className="mt-1 inline-block text-xs font-semibold text-orange-600"
                    onClick={(event) => {
                      event.stopPropagation();
                      onRecall(ticket);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        onRecall(ticket);
                      }
                    }}
                  >
                    Recall
                  </span>
                ) : null}
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {completeStatusLabel(ticket.service_type)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
