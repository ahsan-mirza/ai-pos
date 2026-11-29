import { resolvePriceOptionId, type MenuPriceOption } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";

const portions: MenuPriceOption[] = [
  { id: "half", product_id: "daal", name: "Half", price_cents: 500, position: 0, is_active: true },
  { id: "full", product_id: "daal", name: "Full", price_cents: 900, position: 1, is_active: true },
];

describe("resolvePriceOptionId", () => {
  it("keeps the item price on the default portion when no option price matches", () => {
    expect(resolvePriceOptionId(portions, 945, 945)).toBe("half");
  });

  it("uses the one portion whose price is the charge", () => {
    expect(resolvePriceOptionId(portions, 945, 900)).toBe("full");
  });

  it("treats a zero option price as the item price", () => {
    const inherited = portions.map((option) =>
      option.id === "full" ? { ...option, price_cents: 0 } : option,
    );
    expect(resolvePriceOptionId(inherited, 945, 945)).toBe("full");
  });

  it("does not guess a price that is neither an option nor the item", () => {
    expect(resolvePriceOptionId(portions, 945, 1)).toBeNull();
  });
});
