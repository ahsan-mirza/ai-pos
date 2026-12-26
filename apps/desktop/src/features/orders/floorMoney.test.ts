import { describe, expect, it } from "vitest";
import { formatMoney } from "@ai-pos/shared-types";
import { finiteCents, normalizeFloor, tableStatus } from "./floorMoney";

describe("floor bill totals", () => {
  it("never formats a missing table total as NaN", () => {
    expect(formatMoney(Number.NaN, "AED")).not.toMatch(/NaN/);
    expect(formatMoney(1200, undefined as unknown as string)).toBe("12.00");
    expect(formatMoney(1200, "")).toBe("12.00");
    expect(finiteCents(undefined)).toBe(0);
    expect(finiteCents(null)).toBe(0);
  });

  it("treats FREE and OCCUPIED floor statuses as available or seated", () => {
    expect(tableStatus("FREE")).toBe("free");
    expect(tableStatus("OCCUPIED")).toBe("seated");
    const floor = normalizeFloor({
      store_id: "store",
      areas: [
        {
          id: "area",
          store_id: "store",
          name: "Main Hall",
          position: 0,
          is_active: true,
          tables: [
            {
              id: "t1",
              area_id: "area",
              label: "T1",
              seats: 4,
              shape: "square",
              x: 0,
              y: 0,
              w: 2,
              h: 2,
              is_active: true,
              status: "OCCUPIED" as never,
              order_id: "o1",
              order_number: 1,
              covers: 2,
              seated_at: null,
              open_cents: Number.NaN,
            },
          ],
        },
      ],
    });
    expect(floor.areas[0]?.tables[0]?.status).toBe("seated");
    expect(floor.areas[0]?.tables[0]?.open_cents).toBe(0);
  });
});
