import type { KitchenTicket, TicketStatus } from "@ai-pos/shared-types";

export type OrderChannelFilter = "ALL" | "DINE_IN" | "TAKEAWAY" | "DELIVERY";
export type WorkflowColumnId = "incoming" | "preparing" | "ready" | "completed";
export type LiveConnectionState = "connected" | "reconnecting" | "offline" | "sync_error";

export function columnOf(status: TicketStatus): WorkflowColumnId {
  if (status === "NEW") return "incoming";
  if (status === "PREPARING") return "preparing";
  if (status === "READY") return "ready";
  return "completed";
}

export function serviceLabel(type: string): string {
  if (type === "DINE_IN") return "Dine-In";
  if (type === "TAKEAWAY") return "Takeaway";
  if (type === "DELIVERY") return "Delivery";
  return type.replace(/_/g, " ");
}

export function completeActionLabel(serviceType: string): string {
  return serviceType === "DINE_IN" ? "Mark as Served" : "Mark as Handed Over";
}

export function completeStatusLabel(serviceType: string): string {
  return serviceType === "DINE_IN" ? "Served" : "Handed Over";
}

export function relativeAgo(from: string, now: number): string {
  const mins = Math.max(0, Math.floor((now - Date.parse(from)) / 60_000));
  if (mins < 1) return "Just now";
  if (mins === 1) return "1 min ago";
  return `${mins} min ago`;
}

export function elapsedClock(from: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(from)) / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatClock(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function ticketMatchesSearch(ticket: KitchenTicket, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (`#${ticket.number}`.includes(q) || String(ticket.number).includes(q)) return true;
  if (ticket.label.toLowerCase().includes(q)) return true;
  if (ticket.service_type.toLowerCase().includes(q)) return true;
  return ticket.items.some(
    (item) =>
      item.product_name.toLowerCase().includes(q) ||
      (item.note?.toLowerCase().includes(q) ?? false) ||
      item.modifiers.some(
        (mod) =>
          (mod.option?.toLowerCase().includes(q) ?? false) || (mod.group?.toLowerCase().includes(q) ?? false),
      ),
  );
}

export function ticketMatchesChannel(ticket: KitchenTicket, channel: OrderChannelFilter): boolean {
  if (channel === "ALL") return true;
  return ticket.service_type === channel;
}

export function channelCounts(tickets: KitchenTicket[]): Record<OrderChannelFilter, number> {
  const live = tickets.filter((ticket) => ticket.status !== "BUMPED");
  return {
    ALL: live.length,
    DINE_IN: live.filter((ticket) => ticket.service_type === "DINE_IN").length,
    TAKEAWAY: live.filter((ticket) => ticket.service_type === "TAKEAWAY").length,
    DELIVERY: live.filter((ticket) => ticket.service_type === "DELIVERY").length,
  };
}

/** Diff line ids that were added or changed after a POS amendment. */
export function amendedLineIds(previous: KitchenTicket | undefined, next: KitchenTicket): Set<string> {
  const highlighted = new Set<string>();
  if (!previous) {
    for (const item of next.items) highlighted.add(item.id);
    return highlighted;
  }
  const prior = new Map(previous.items.map((item) => [item.id, item]));
  for (const item of next.items) {
    const was = prior.get(item.id);
    if (!was) {
      highlighted.add(item.id);
      continue;
    }
    if (
      was.quantity !== item.quantity ||
      was.note !== item.note ||
      was.voided_at !== item.voided_at ||
      JSON.stringify(was.modifiers) !== JSON.stringify(item.modifiers)
    ) {
      highlighted.add(item.id);
    }
  }
  return highlighted;
}

export function chime(): void {
  try {
    const context = new AudioContext();
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = 880;
    gain.gain.value = 0.08;
    tone.connect(gain).connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.25);
  } catch {
    // Audio is optional until the kitchen screen has been tapped.
  }
}
