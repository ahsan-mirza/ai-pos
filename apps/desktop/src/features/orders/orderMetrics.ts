import type { Order } from "@ai-pos/shared-types";
import { aggregateService, KITCHEN_LABEL as floorKitchenLabel } from "@ai-pos/ui";

/** A tab is ready only when every sent line is ready. */
export function tabKitchen(order: Order): string | null {
  const live = order.items.filter((item) => item.voided_at === null);
  const sent = live.filter((item) => item.sent_at !== null || item.kitchen_status);
  if (sent.length === 0) return null;
  const kitchen = aggregateService({
    sent: sent.length,
    marks: sent.map((item) => item.kitchen_status ?? ""),
    paid: 0,
    unpaid: 0,
    billRequested: false,
    hasItems: true,
  }).kitchen;
  return floorKitchenLabel[kitchen] || null;
}

export function orderKitchenLabel(order: Order): string {
  const live = order.items.filter((item) => item.voided_at === null);
  if (live.length === 0) return "New";
  const sent = live.filter((item) => item.sent_at !== null);
  if (sent.length === 0) return "New";
  const served = sent.filter((item) => item.kitchen_status === "bumped").length;
  const ready = sent.filter((item) => item.kitchen_status === "ready" || item.kitchen_status === "bumped").length;
  const preparing = sent.filter((item) => item.kitchen_status === "preparing").length;
  if (served === sent.length) return "Served";
  if (ready === sent.length) return "Ready";
  if (ready > 0 || (preparing > 0 && sent.length > preparing)) return "Partially ready";
  if (preparing > 0) return "Preparing";
  return "Sent to kitchen";
}

export function serviceTypeLabel(order: Order): string {
  if (order.service_type === "DELIVERY") return order.channel_name ? `Delivery · ${order.channel_name}` : "Delivery";
  if (order.service_type === "TAKEAWAY") return "Takeaway";
  return "Dine-in";
}

export function minutesSince(iso: string | null): number {
  if (!iso) return 0;
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at) || at > Date.now() + 60_000) return 0;
  return Math.max(0, Math.floor((Date.now() - at) / 60_000));
}

export function safeSeatedAt(iso: string | null): string | null {
  if (!iso) return null;
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at) || at > Date.now() + 60_000) return null;
  return iso;
}
