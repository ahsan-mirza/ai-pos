import {
  emptyProductForm,
  isMenuSkuHidden,
  productCreateBody,
  productFormSections,
  specsGenerateLabel,
  validateProductForm,
} from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";

describe("restaurant and cafe product form SKU policy", () => {
  it("hides SKU for restaurant and cafe only", () => {
    expect(isMenuSkuHidden("restaurant")).toBe(true);
    expect(isMenuSkuHidden("cafe")).toBe(true);
    expect(isMenuSkuHidden("quick_service")).toBe(false);
    expect(isMenuSkuHidden("grocery")).toBe(false);
    expect(specsGenerateLabel(true)).not.toContain("SKU");
  });

  it("allows create without a SKU and never invents one", () => {
    const state = emptyProductForm("store-a", true);
    state.name = "Chicken Karahi";
    state.barcode = "281000000999";
    state.price = "12.00";
    state.categoryId = "cat-1";
    state.sku = "SHOULD-NOT-SEND";
    const errors = validateProductForm(state, {
      editing: false,
      pharmacy: false,
      dispensingClass: "",
      skuHidden: true,
      autoBarcode: true,
    });
    expect(errors.sku).toBeUndefined();
    expect(productCreateBody(state, { fashion: false, fnb: true, variantKeys: [], pharmacy: null, skuHidden: true }).sku).toBeNull();
  });

  it("keeps the shared section order for menu forms", () => {
    const ids = productFormSections({ menuRecipe: true }).map((section) => section.id);
    expect(ids[0]).toBe("product-section-photos");
    expect(ids).toContain("product-section-pricing");
    expect(ids).toContain("product-section-recipe");
    expect(ids.at(-1)).toBe("product-section-stock");
  });
});
