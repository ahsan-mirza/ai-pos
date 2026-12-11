import { describe, expect, it } from "vitest";
import {
  formatStockQty,
  parseQuantity,
  projectedStock,
  removableUnits,
  stockUnit,
} from "./stockAdjustmentMath";

describe("stockAdjustmentMath", () => {
  it("uses grams for weighed stock and units otherwise", () => {
    expect(stockUnit({ sold_by_weight: true })).toBe("g");
    expect(stockUnit({ sold_by_weight: false })).toBe("u");
    expect(stockUnit(null)).toBe("u");
  });

  it("parses quantities and projects add/remove impact", () => {
    expect(parseQuantity("1.5")).toBe(1.5);
    expect(parseQuantity("-1")).toBeNull();
    expect(projectedStock(42, "remove", 1)).toEqual({ change: -1, after: 41 });
    expect(projectedStock(42, "add", 3)).toEqual({ change: 3, after: 45 });
  });

  it("respects reserved stock when computing removable units", () => {
    expect(removableUnits({ quantity_on_hand: 42, quantity_reserved: 5 })).toBe(37);
    expect(formatStockQty(42, "g")).toContain("g");
  });
});
