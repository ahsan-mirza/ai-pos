import { ticketAge, type KitchenTicket } from "@ai-pos/shared-types";
import { KitchenOrderActions } from "./KitchenOrderActions";
import { KitchenOrderHeader } from "./KitchenOrderHeader";
import { KitchenOrderItem } from "./KitchenOrderItem";
import type { WorkflowColumnId } from "./helpers";

const ACCENT: Record<WorkflowColumnId, string> = {
  incoming: "border-t-orange-500",
  preparing: "border-t-sky-500",
  ready: "border-t-emerald-500",
  completed: "border-t-zinc-300 dark:border-t-zinc-600",
};

export function KitchenOrderCard({
  ticket,
  column,
  now,
  warnMinutes,
  lateMinutes,
  amendedItemIds,
  busy,
  canOperate,
  onAdvance,
  onUpdate,
  onDetails,
  onRecall,
  onMarkItemReady,
  compact,
}: {
  ticket: KitchenTicket;
  column: WorkflowColumnId;
  now: number;
  warnMinutes: number;
  lateMinutes: number;
  amendedItemIds?: Set<string>;
  busy?: boolean;
  canOperate: boolean;
  onAdvance: () => void;
  onUpdate?: () => void;
  onDetails?: () => void;
  onRecall?: () => void;
  onMarkItemReady?: (itemId: string) => void;
  compact?: boolean;
}) {
  const age = ticketAge(ticket.fired_at, now, warnMinutes, lateMinutes);
  const timerFrom =
    column === "preparing"
      ? ticket.started_at ?? ticket.fired_at
      : column === "ready"
        ? ticket.ready_at ?? ticket.fired_at
        : ticket.fired_at;
  const timerMode = column === "incoming" ? "ago" : "clock";
  const timerTone = column === "ready" ? "ready" : column === "preparing" ? "warn" : "neutral";
  const canItemReady = canOperate && (ticket.status === "NEW" || ticket.status === "PREPARING");

  if (compact) {
    return (
      <article
        className={`rounded-2xl border border-zinc-200 border-t-4 bg-white p-3 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 ${ACCENT[column]}`}
        data-kds="order-card"
        data-status={ticket.status}
      >
        <KitchenOrderHeader ticket={ticket} now={now} age={age} timerMode="ago" timerFrom={ticket.bumped_at ?? ticket.fired_at} />
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {ticket.items.filter((item) => !item.voided_at).length} items
        </p>
        {onRecall ? (
          <div className="mt-3">
            <KitchenOrderActions ticket={ticket} busy={busy} canOperate={canOperate} onAdvance={onAdvance} onRecall={onRecall} />
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <article
      className={`flex flex-col rounded-2xl border border-zinc-200 border-t-4 bg-white p-3 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 ${ACCENT[column]}`}
      data-kds="order-card"
      data-status={ticket.status}
    >
      <KitchenOrderHeader
        ticket={ticket}
        now={now}
        age={age}
        timerMode={timerMode}
        timerTone={timerTone}
        timerFrom={timerFrom}
      />
      <ul className="mt-3 space-y-1">
        {ticket.items.map((item) => (
          <KitchenOrderItem
            key={item.id}
            item={item}
            amended={amendedItemIds?.has(item.id)}
            canMarkReady={canItemReady}
            onMarkReady={onMarkItemReady ? () => onMarkItemReady(item.id) : undefined}
          />
        ))}
      </ul>
      <div className="mt-3">
        <KitchenOrderActions
          ticket={ticket}
          busy={busy}
          canOperate={canOperate}
          onAdvance={onAdvance}
          onUpdate={onUpdate}
          onDetails={onDetails}
          onRecall={onRecall}
        />
      </div>
    </article>
  );
}
