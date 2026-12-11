import { describe, expect, it } from "vitest";
import type { KitchenTicket } from "@ai-pos/shared-types";
import {
  amendedLineIds,
  channelCounts,
  columnOf,
  completeActionLabel,
  ticketMatchesChannel,
  ticketMatchesSearch,
} from "./helpers";
import { connectionFromTransport, shouldResetSinceOnReconnect } from "./KitchenReconnectManager";
import { sessionKitchenFromLive } from "../checkout/fnb/kitchenLiveStatus";

function ticket(partial: Partial<KitchenTicket> & Pick<KitchenTicket, "id" | "status" | "service_type">): KitchenTicket {
  return {
    station_id: "station-1",
    station_name: "Hot",
    print_tickets: false,
    order_id: "order-1",
    sale_id: null,
    number: 12,
    label: "Table C1",
    fired_at: "2026-05-01T10:00:00.000Z",
    started_at: null,
    ready_at: null,
    bumped_at: null,
    updated_at: "2026-05-01T10:00:00.000Z",
    items: [
      {
        id: "line-1",
        order_item_id: "oi-1",
        product_name: "Chicken Biryani",
        quantity: 1,
        modifiers: [],
        seat: null,
        note: null,
        ready_at: null,
        voided_at: null,
      },
    ],
    ...partial,
  };
}

describe("kitchen display helpers", () => {
  it("maps ticket statuses onto workflow columns", () => {
    expect(columnOf("NEW")).toBe("incoming");
    expect(columnOf("PREPARING")).toBe("preparing");
    expect(columnOf("READY")).toBe("ready");
    expect(columnOf("BUMPED")).toBe("completed");
  });

  it("labels complete actions by service type", () => {
    expect(completeActionLabel("DINE_IN")).toBe("Mark as Served");
    expect(completeActionLabel("TAKEAWAY")).toBe("Mark as Handed Over");
    expect(completeActionLabel("DELIVERY")).toBe("Mark as Handed Over");
  });

  it("filters and counts by channel without inventing rows", () => {
    const rows = [
      ticket({ id: "a", status: "NEW", service_type: "DINE_IN" }),
      ticket({ id: "b", status: "PREPARING", service_type: "TAKEAWAY", number: 13 }),
      ticket({ id: "c", status: "BUMPED", service_type: "DELIVERY", number: 14 }),
    ];
    expect(channelCounts(rows)).toEqual({ ALL: 2, DINE_IN: 1, TAKEAWAY: 1, DELIVERY: 0 });
    expect(ticketMatchesChannel(rows[0]!, "DINE_IN")).toBe(true);
    expect(ticketMatchesChannel(rows[1]!, "DINE_IN")).toBe(false);
  });

  it("searches order number, table and item names", () => {
    const row = ticket({ id: "a", status: "NEW", service_type: "DINE_IN", number: 1028, label: "Table C1" });
    expect(ticketMatchesSearch(row, "1028")).toBe(true);
    expect(ticketMatchesSearch(row, "c1")).toBe(true);
    expect(ticketMatchesSearch(row, "biryani")).toBe(true);
    expect(ticketMatchesSearch(row, "pizza")).toBe(false);
  });

  it("highlights only amended lines while preserving ids", () => {
    const previous = ticket({ id: "a", status: "PREPARING", service_type: "DINE_IN" });
    const next = ticket({
      id: "a",
      status: "PREPARING",
      service_type: "DINE_IN",
      items: [
        previous.items[0]!,
        {
          id: "line-2",
          order_item_id: "oi-2",
          product_name: "Extra Naan",
          quantity: 2,
          modifiers: [],
          seat: null,
          note: "butter",
          ready_at: null,
          voided_at: null,
        },
      ],
    });
    expect([...amendedLineIds(previous, next)]).toEqual(["line-2"]);
  });
});

describe("kitchen reconnect + POS live mapping", () => {
  it("keeps transport health separate from sync errors", () => {
    expect(connectionFromTransport(true, false)).toBe("connected");
    expect(connectionFromTransport(false, false)).toBe("reconnecting");
    expect(connectionFromTransport(true, true)).toBe("sync_error");
    expect(connectionFromTransport(false, true)).toBe("offline");
    expect(shouldResetSinceOnReconnect(false, true)).toBe(true);
    expect(shouldResetSinceOnReconnect(true, true)).toBe(false);
  });

  it("maps ORDER_STATUS_CHANGED kitchen_status onto checkout ticket badges", () => {
    expect(sessionKitchenFromLive("preparing")).toBe("PREPARING");
    expect(sessionKitchenFromLive("ready")).toBe("READY");
    expect(sessionKitchenFromLive("bumped")).toBe("SERVED");
    expect(sessionKitchenFromLive("new")).toBe("SENT_TO_KDS");
    expect(sessionKitchenFromLive("nope")).toBeNull();
  });
});
