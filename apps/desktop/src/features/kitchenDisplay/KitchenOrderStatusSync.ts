import { NEXT_TICKET_STATUS, type KitchenTicket, type TicketStatus } from "@ai-pos/shared-types";
import { kdsApi } from "./kdsApi";

/**
 * Shared order-status update integration: optimistic local patch, then authoritative
 * WebSocket kitchen:status or REST fallback. Success is only kept after the server ack
 * (live ticket frame or REST response); rejected frames roll back via snapshots.
 */
export async function advanceTicketStatus(params: {
  ticket: KitchenTicket;
  sendStatus: (ticketId: string, status: TicketStatus | "START") => boolean;
  applyOptimistic: (ticket: KitchenTicket) => void;
  applyAuthoritative: (ticket: KitchenTicket) => void;
  restore: (ticket: KitchenTicket) => void;
  rememberSnapshot: (ticket: KitchenTicket) => void;
  clearSnapshot: (ticketId: string) => void;
}): Promise<void> {
  const next = NEXT_TICKET_STATUS[params.ticket.status];
  if (next === null) return;
  params.rememberSnapshot(params.ticket);
  params.applyOptimistic({ ...params.ticket, status: next });
  if (params.sendStatus(params.ticket.id, next)) return;
  try {
    const saved = await kdsApi.setStatus(params.ticket.id, next);
    params.clearSnapshot(params.ticket.id);
    params.applyAuthoritative(saved);
  } catch {
    params.restore(params.ticket);
    params.clearSnapshot(params.ticket.id);
    throw new Error("Could not update the ticket.");
  }
}

export async function markTicketItemReady(params: {
  ticket: KitchenTicket;
  itemId: string;
  applyOptimistic: (ticket: KitchenTicket) => void;
  applyAuthoritative: (ticket: KitchenTicket) => void;
  restore: (ticket: KitchenTicket) => void;
  rememberSnapshot: (ticket: KitchenTicket) => void;
  clearSnapshot: (ticketId: string) => void;
}): Promise<void> {
  params.rememberSnapshot(params.ticket);
  params.applyOptimistic({
    ...params.ticket,
    status: params.ticket.status === "NEW" ? "PREPARING" : params.ticket.status,
    items: params.ticket.items.map((item) =>
      item.id === params.itemId ? { ...item, ready_at: new Date().toISOString() } : item,
    ),
  });
  try {
    const saved = await kdsApi.markItemReady(params.ticket.id, params.itemId);
    params.clearSnapshot(params.ticket.id);
    params.applyAuthoritative(saved);
  } catch {
    params.restore(params.ticket);
    params.clearSnapshot(params.ticket.id);
    throw new Error("Could not mark that item ready.");
  }
}
