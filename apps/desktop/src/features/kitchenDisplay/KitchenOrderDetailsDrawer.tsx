import { X } from "lucide-react";
import { modifierSummary, type KitchenTicket } from "@ai-pos/shared-types";
import { KitchenActivityTimeline } from "./KitchenActivityTimeline";
import { completeStatusLabel, formatClock, serviceLabel } from "./helpers";

export function KitchenOrderDetailsDrawer({
  ticket,
  open,
  onClose,
}: {
  ticket: KitchenTicket | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!open || ticket === null) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40 p-3 sm:p-4" role="dialog" aria-modal="true" data-kds="details-drawer">
      <div className="flex h-full w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-zinc-950">
        <header className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Ticket #{ticket.number}</h3>
            <p className="text-sm text-zinc-500">
              {serviceLabel(ticket.service_type)} · {ticket.label}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close ticket details"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-zinc-400">Station</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-100">{ticket.station_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-400">Status</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-100">
                {ticket.status === "BUMPED" ? completeStatusLabel(ticket.service_type) : ticket.status}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-400">Fired</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-100">{formatClock(ticket.fired_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-400">Ready</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-100">{formatClock(ticket.ready_at)}</dd>
            </div>
          </dl>
          <ul className="space-y-2">
            {ticket.items.map((item) => (
              <li key={item.id} className="rounded-xl border border-zinc-200 px-3 py-2 dark:border-zinc-800">
                <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                  {item.quantity}× {item.product_name}
                </p>
                {item.modifiers.length > 0 ? (
                  <p className="text-xs text-zinc-500">{modifierSummary(item.modifiers)}</p>
                ) : null}
                {item.note ? <p className="text-xs italic text-zinc-600">“{item.note}”</p> : null}
              </li>
            ))}
          </ul>
          <KitchenActivityTimeline ticket={ticket} />
        </div>
      </div>
    </div>
  );
}
