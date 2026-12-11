import { Check, ChevronDown, MoreHorizontal } from "lucide-react";
import type { KitchenTicket, TicketStatus } from "@ai-pos/shared-types";
import { completeActionLabel } from "./helpers";

export function KitchenOrderActions({
  ticket,
  busy,
  canOperate,
  onAdvance,
  onUpdate,
  onDetails,
  onRecall,
}: {
  ticket: KitchenTicket;
  busy?: boolean;
  canOperate: boolean;
  onAdvance: () => void;
  onUpdate?: () => void;
  onDetails?: () => void;
  onRecall?: () => void;
}) {
  const status: TicketStatus = ticket.status;
  if (status === "BUMPED") {
    return onRecall && canOperate ? (
      <button
        type="button"
        disabled={busy}
        onClick={onRecall}
        className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
      >
        Recall
      </button>
    ) : null;
  }

  if (status === "NEW") {
    return (
      <button
        type="button"
        disabled={busy || !canOperate}
        onClick={onAdvance}
        className="inline-flex h-12 min-h-[3rem] w-full items-center justify-center rounded-xl bg-orange-500 text-base font-semibold text-white shadow-sm shadow-orange-500/20 disabled:opacity-50"
      >
        Start Cooking
      </button>
    );
  }

  if (status === "PREPARING") {
    return (
      <div className="flex gap-2">
        {onUpdate ? (
          <button
            type="button"
            disabled={busy || !canOperate}
            onClick={onUpdate}
            className="inline-flex h-12 min-h-[3rem] flex-1 items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Update
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy || !canOperate}
          onClick={onAdvance}
          className="inline-flex h-12 min-h-[3rem] flex-[1.2] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Ready
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={busy || !canOperate}
        onClick={onAdvance}
        className="inline-flex h-12 min-h-[3rem] flex-1 items-center justify-center rounded-xl bg-emerald-500 text-sm font-semibold text-white disabled:opacity-50"
      >
        {completeActionLabel(ticket.service_type)}
      </button>
      {onDetails ? (
        <button
          type="button"
          aria-label="More ticket actions"
          disabled={busy}
          onClick={onDetails}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
