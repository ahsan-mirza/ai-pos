import { describe, expect, it } from "vitest";
import { isIssuedTag, isPlaceholderTag, keptServiceTag, occupyAreas, openSession, orderHeader, sessionsForTable, uuidV7, type TableSession } from "./tableSessions";
import type { DiningArea } from "@ai-pos/shared-types";

function session(overrides: Partial<TableSession> = {}): TableSession {
  return {
    id: "c49bc0fc-bf6a-4b01-8ce8-aaca502032bd",
    tenant_id: "portion",
    store_id: "store",
    table_number: "Delivery",
    guest_count: 1,
    guest_name: "Portion Rider",
    address: "12 Acceptance Road",
    phone: "0502223344",
    order_mode: "delivery",
    status: "OPEN",
    server_order_id: null,
    server_revision: 0,
    created_at: "2026-11-22T21:00:00.000Z",
    updated_at: "2026-11-22T21:00:00.000Z",
    items: [],
    ...overrides,
  };
}

describe("delivery order header", () => {
  it("sends the guest phone and street address with a delivery ticket", () => {
    expect(orderHeader(session())).toEqual({
      name: "Portion Rider",
      covers: 1,
      deliveryPhone: "0502223344",
      deliveryAddress: "12 Acceptance Road",
    });
  });

  it("keeps zone and driver off the server address", () => {
    const packed = ["12 Acceptance Road", "City", "Sam", "18:00"].join("\u001f");
    expect(orderHeader(session({ address: packed })).deliveryAddress).toBe("12 Acceptance Road");
  });

  it("keeps an issued tag when the guest or pickup changes", () => {
    expect(isPlaceholderTag("Takeaway")).toBe(true);
    expect(isPlaceholderTag("")).toBe(true);
    expect(isIssuedTag("TW001")).toBe(true);
    expect(isIssuedTag("TW-AB12-001")).toBe(true);
    expect(isIssuedTag("TW1")).toBe(false);
    expect(keptServiceTag("TW001", "TW999", "takeaway")).toBe("TW001");
    expect(keptServiceTag("Takeaway", "TW002", "takeaway")).toBe("TW002");
    expect(keptServiceTag("TW1", "TW002", "takeaway")).toBe("TW1");
    const existing = session({ order_mode: "takeaway", table_number: "TW001", guest_name: "Amina" });
    const updated = openSession({
      storeId: existing.store_id,
      mode: "takeaway",
      tableNumber: "TW999",
      guestCount: 1,
      guestName: "Noura",
      phone: "0501111111",
      address: "18:30",
      existing,
    });
    expect(updated.id).toBe(existing.id);
    expect(updated.table_number).toBe("TW001");
    expect(updated.guest_name).toBe("Noura");
    expect(updated.phone).toBe("0501111111");
    const seated = openSession({
      storeId: existing.store_id,
      mode: "dine_in",
      tableNumber: "5",
      guestCount: 2,
      existing,
    });
    expect(seated.table_number).toBe("5");
  });

  it("keeps a locally seated table occupied for the next cashier", () => {
    const ticket = openSession({
      storeId: "store",
      mode: "dine_in",
      tableNumber: "T1",
      guestCount: 2,
      userId: "11111111-1111-4111-8111-111111111111",
      tableId: "33333333-3333-4333-8333-333333333333",
    });
    expect(uuidV7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(ticket.created_by_user_id).toBe("11111111-1111-4111-8111-111111111111");
    const areas: DiningArea[] = [
      {
        id: "area",
        store_id: "store",
        name: "Room",
        position: 0,
        is_active: true,
        tables: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            area_id: "area",
            label: "T1",
            seats: 4,
            shape: "square",
            x: 0,
            y: 0,
            w: 1,
            h: 1,
            is_active: true,
            status: "free",
            order_id: null,
            order_number: null,
            covers: 0,
            seated_at: null,
            open_cents: 0,
          },
        ],
      },
    ];
    const painted = occupyAreas(areas, [ticket]);
    expect(painted[0]?.tables[0]?.status).toBe("seated");
    expect(painted[0]?.tables[0]?.order_id).toBe(ticket.id);
    expect(occupyAreas(areas, [{ ...ticket, created_by_user_id: "22222222-2222-4222-8222-222222222222" }])[0]?.tables[0]?.status).toBe("seated");
  });

  it("clears the seating that belongs to this table and leaves other tables", () => {
    const here = session({ id: "here", order_mode: "dine_in", table_number: "C1", table_id: "table-c1", server_order_id: "order-1" });
    const other = session({ id: "other", order_mode: "dine_in", table_number: "C2", table_id: "table-c2" });
    const closed = session({ id: "old", order_mode: "dine_in", table_number: "C1", status: "CLOSED" });
    expect(sessionsForTable([here, other, closed], { id: "order-1", table_id: "table-c1", table_label: "C1" }).map((row) => row.id)).toEqual(["here"]);
  });

  it("does not treat a takeaway phone as a delivery address", () => {
    expect(orderHeader(session({ order_mode: "takeaway", table_number: "TW1" }))).toEqual({
      name: "Portion Rider",
      covers: 1,
    });
  });
});
