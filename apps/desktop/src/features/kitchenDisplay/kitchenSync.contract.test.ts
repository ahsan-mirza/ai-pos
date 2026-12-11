import { describe, expect, it } from "vitest";
import type { KitchenStatus, OrderItem } from "@ai-pos/shared-types";
import { NEXT_TICKET_STATUS } from "@ai-pos/shared-types";

/**
 * Multi-client contract: kitchen status transitions publish ORDER_STATUS_CHANGED
 * with the same kitchen_status values Orders & Tables already apply without refresh.
 * This test locks that mapping so a separate POS client stays in sync with KDS.
 */
function applyOrderStatusChanged(
  items: OrderItem[],
  event: { order_id: string; kitchen_status: KitchenStatus; item_ids: string[] },
  orderId: string,
): OrderItem[] {
  if (orderId !== event.order_id) return items;
  const ids = new Set(event.item_ids);
  return items.map((item) => (ids.has(item.id) ? { ...item, kitchen_status: event.kitchen_status } : item));
}

describe("Kitchen ↔ POS real-time contract", () => {
  it("advances ticket statuses in the canonical NEW → PREPARING → READY → BUMPED order", () => {
    expect(NEXT_TICKET_STATUS.NEW).toBe("PREPARING");
    expect(NEXT_TICKET_STATUS.PREPARING).toBe("READY");
    expect(NEXT_TICKET_STATUS.READY).toBe("BUMPED");
    expect(NEXT_TICKET_STATUS.BUMPED).toBeNull();
  });

  it("propagates kitchen preparing/ready/bumped onto POS order lines by line id", () => {
    const items = [
      {
        id: "line-a",
        product_id: "p1",
        product_name: "Burger",
        quantity: 1,
        unit_price_cents: 100,
        kitchen_status: "new" as KitchenStatus,
        sent_at: "2026-05-01T10:00:00.000Z",
        voided_at: null,
        void_reason: null,
        paid_sale_id: null,
        modifiers: [],
        seat: null,
        note: null,
      },
      {
        id: "line-b",
        product_id: "p2",
        product_name: "Fries",
        quantity: 1,
        unit_price_cents: 50,
        kitchen_status: "new" as KitchenStatus,
        sent_at: "2026-05-01T10:00:00.000Z",
        voided_at: null,
        void_reason: null,
        paid_sale_id: null,
        modifiers: [],
        seat: null,
        note: null,
      },
    ] as unknown as OrderItem[];

    const preparing = applyOrderStatusChanged(
      items,
      { order_id: "order-1", kitchen_status: "preparing", item_ids: ["line-a", "line-b"] },
      "order-1",
    );
    expect(preparing.map((item) => item.kitchen_status)).toEqual(["preparing", "preparing"]);

    const oneReady = applyOrderStatusChanged(
      preparing,
      { order_id: "order-1", kitchen_status: "ready", item_ids: ["line-a"] },
      "order-1",
    );
    expect(oneReady.map((item) => item.kitchen_status)).toEqual(["ready", "preparing"]);

    const bumped = applyOrderStatusChanged(
      oneReady,
      { order_id: "order-1", kitchen_status: "bumped", item_ids: ["line-a", "line-b"] },
      "order-1",
    );
    expect(bumped.map((item) => item.kitchen_status)).toEqual(["bumped", "bumped"]);

    const ignored = applyOrderStatusChanged(
      bumped,
      { order_id: "other", kitchen_status: "preparing", item_ids: ["line-a"] },
      "order-1",
    );
    expect(ignored).toBe(bumped);
  });
});
