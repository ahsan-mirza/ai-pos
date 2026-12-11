import { describe, expect, it } from "vitest";
import {
  WASTE_REASON_CODES,
  isWasteMovement,
  isoDate,
  validateWasteDraft,
  wasteReasonLabel,
} from "./voidWasteApi";

describe("void & waste helpers", () => {
  it("labels waste reasons and filters waste movements", () => {
    expect(wasteReasonLabel("SPOILAGE")).toMatch(/spoilage/i);
    expect(WASTE_REASON_CODES).toContain("SPOILAGE");
    expect(WASTE_REASON_CODES).not.toContain("STOLEN_SHRINKAGE");
    expect(
      isWasteMovement({
        id: "1",
        product_id: "p1",
        sku: "SKU",
        product_name: "Milk",
        store_id: "s1",
        store_code: "MAIN",
        movement_type: "DAMAGE_SHRINKAGE",
        quantity: -2,
        quantity_after: 8,
        reference_type: "manual_adjustment",
        reference_id: "a1",
        reason_code: "SPOILAGE",
        user_name: "Alex",
        note: "Spoiled batch",
        created_at: new Date().toISOString(),
      }),
    ).toBe(true);
    expect(
      isWasteMovement({
        id: "2",
        product_id: "p1",
        sku: "SKU",
        product_name: "Milk",
        store_id: "s1",
        store_code: "MAIN",
        movement_type: "RECEIVE",
        quantity: 10,
        quantity_after: 18,
        reference_type: "purchase",
        reference_id: "po1",
        reason_code: null,
        user_name: "Alex",
        note: "",
        created_at: new Date().toISOString(),
      }),
    ).toBe(false);
  });

  it("validates waste drafts against audit note rules", () => {
    expect(
      validateWasteDraft({
        productId: "",
        quantity: "1",
        reason: "SPOILAGE",
        note: "long enough note",
      }),
    ).toMatch(/product/i);
    expect(
      validateWasteDraft({
        productId: "p1",
        quantity: "0",
        reason: "SPOILAGE",
        note: "long enough note",
      }),
    ).toMatch(/quantity/i);
    expect(
      validateWasteDraft({
        productId: "p1",
        quantity: "1",
        reason: "SPOILAGE",
        note: "short",
      }),
    ).toMatch(/note/i);
    expect(
      validateWasteDraft({
        productId: "p1",
        quantity: "1.5",
        reason: "SPOILAGE",
        note: "Spoiled prep for lunch service",
      }),
    ).toBeNull();
    expect(isoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
