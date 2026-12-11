import { X } from "lucide-react";
import type { KitchenTicket } from "@ai-pos/shared-types";
import { KitchenOrderItem } from "./KitchenOrderItem";

/** Supported per-item preparation updates for a ticket already in Preparing. */
export function KitchenOrderUpdateModal({
  ticket,
  open,
  busy,
  canOperate,
  onClose,
  onMarkItemReady,
  onMarkOrderReady,
}: {
  ticket: KitchenTicket | null;
  open: boolean;
  busy?: boolean;
  canOperate: boolean;
  onClose: () => void;
  onMarkItemReady: (itemId: string) => void;
  onMarkOrderReady: () => void;
}) {
  if (!open || ticket === null) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-3 sm:items-center" role="dialog" aria-modal="true" data-kds="update-modal">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-zinc-950">
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Update ticket #{ticket.number}</h3>
            <p className="text-sm text-zinc-500">Mark individual lines ready, then the whole ticket.</p>
          </div>
          <button
            type="button"
            aria-label="Close update dialog"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 dark:border-zinc-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <ul className="max-h-[50vh] space-y-1 overflow-y-auto px-3 py-3">
          {ticket.items.map((item) => (
            <KitchenOrderItem
              key={item.id}
              item={item}
              canMarkReady={canOperate && !item.voided_at && !item.ready_at}
              onMarkReady={() => onMarkItemReady(item.id)}
            />
          ))}
        </ul>
        <footer className="flex gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-zinc-200 text-sm font-semibold dark:border-zinc-700"
          >
            Close
          </button>
          <button
            type="button"
            disabled={busy || !canOperate}
            onClick={onMarkOrderReady}
            className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-emerald-500 text-sm font-semibold text-white disabled:opacity-50"
          >
            Mark order Ready
          </button>
        </footer>
      </div>
    </div>
  );
}
