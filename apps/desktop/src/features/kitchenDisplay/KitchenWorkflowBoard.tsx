import type { KitchenTicket } from "@ai-pos/shared-types";
import { KitchenCompletedOrders } from "./KitchenCompletedOrders";
import { KitchenOrderCard } from "./KitchenOrderCard";
import { KitchenWorkflowColumn } from "./KitchenWorkflowColumn";
import { columnOf, type WorkflowColumnId } from "./helpers";

const COLUMNS: WorkflowColumnId[] = ["incoming", "preparing", "ready", "completed"];

export function KitchenWorkflowBoard({
  tickets,
  now,
  warnMinutes,
  lateMinutes,
  amendments,
  busyIds,
  canOperate,
  onAdvance,
  onUpdate,
  onDetails,
  onRecall,
  onMarkItemReady,
}: {
  tickets: KitchenTicket[];
  now: number;
  warnMinutes: number;
  lateMinutes: number;
  amendments: Map<string, Set<string>>;
  busyIds: Set<string>;
  canOperate: boolean;
  onAdvance: (ticket: KitchenTicket) => void;
  onUpdate: (ticket: KitchenTicket) => void;
  onDetails: (ticket: KitchenTicket) => void;
  onRecall: (ticket: KitchenTicket) => void;
  onMarkItemReady: (ticket: KitchenTicket, itemId: string) => void;
}) {
  const byColumn = Object.fromEntries(
    COLUMNS.map((id) => [id, tickets.filter((ticket) => columnOf(ticket.status) === id)]),
  ) as Record<WorkflowColumnId, KitchenTicket[]>;

  return (
    <div
      className="grid grid-flow-col auto-cols-[minmax(17rem,1fr)] gap-3 overflow-x-auto pb-1 lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-4"
      data-kds="workflow-board"
    >
      {COLUMNS.map((id) => {
        const rows = byColumn[id];
        return (
          <KitchenWorkflowColumn key={id} id={id} count={rows.length}>
            {id === "completed" ? (
              <KitchenCompletedOrders
                tickets={rows}
                canOperate={canOperate}
                onSelect={onDetails}
                onRecall={onRecall}
              />
            ) : (
              rows.map((ticket) => (
                <KitchenOrderCard
                  key={ticket.id}
                  ticket={ticket}
                  column={id}
                  now={now}
                  warnMinutes={warnMinutes}
                  lateMinutes={lateMinutes}
                  amendedItemIds={amendments.get(ticket.id)}
                  busy={busyIds.has(ticket.id)}
                  canOperate={canOperate}
                  onAdvance={() => onAdvance(ticket)}
                  onUpdate={id === "preparing" ? () => onUpdate(ticket) : undefined}
                  onDetails={() => onDetails(ticket)}
                  onMarkItemReady={(itemId) => onMarkItemReady(ticket, itemId)}
                />
              ))
            )}
          </KitchenWorkflowColumn>
        );
      })}
    </div>
  );
}
