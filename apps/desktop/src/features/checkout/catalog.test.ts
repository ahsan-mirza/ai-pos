import { describe, expect, it } from "vitest";
import type { ProductUpsert } from "@ai-pos/shared-types";
import { BUNDLED_DEMO_IDS, catalogAfterFailure, catalogAfterRefresh, mergeCatalog, sellableProductCount, withoutBundledDemo } from "./catalog";

function product(id: string, name: string): ProductUpsert {
  return { id, sku: id, name, price_cents: 100, currency: "PKR", stock_quantity: 1 } as ProductUpsert;
}

describe("checkout catalogue loading", () => {
  it("drops the bundled sample rows", () => {
    const demo = product([...BUNDLED_DEMO_IDS][0]!, "USB-C Cable");
    const real = product("real-1", "Basmati Rice 5kg");
    expect(withoutBundledDemo([demo, real]).map((row) => row.name)).toEqual(["Basmati Rice 5kg"]);
  });

  it("keeps the current catalogue when a refresh fails and does not raise a banner", () => {
    const current = [product("real-1", "Basmati Rice 5kg")];
    const next = mergeCatalog(current, {
      products: [],
      source: "cache",
      message: "Unable to refresh the catalogue. Showing the last synchronized products.",
    });
    expect(next.products).toEqual(current);
    expect(next.message).toBeNull();
  });

  it("drops the offline refresh notice when the last products are still on screen", () => {
    const current = [product("real-1", "Basmati Rice 5kg")];
    const next = mergeCatalog(current, {
      products: current,
      source: "cache",
      message: "Unable to refresh the catalogue. Showing the last synchronized products.",
    });
    expect(next.products).toEqual(current);
    expect(next.message).toBeNull();
  });

  it("paints a dish the background pull stored even when the server cursor matches", () => {
    const current = [product("real-1", "Daal channa")];
    const arrived = product("dish-1", "Chicken Karahi");
    arrived.category = "Karahi";
    arrived.is_active = true;
    const next = catalogAfterRefresh(current, {
      products: [...current, arrived],
      source: "api",
      message: null,
      unchanged: true,
    });
    expect(next.unchanged).toBe(false);
    expect(next.products.map((row) => row.name)).toEqual(["Daal channa", "Chicken Karahi"]);
  });

  it("keeps the on-screen dishes when a matching cursor has the same rows", () => {
    const current = [product("real-1", "Daal channa")];
    const next = catalogAfterRefresh(current, {
      products: [product("real-1", "Daal channa")],
      source: "api",
      message: null,
      unchanged: true,
    });
    expect(next.unchanged).toBe(true);
    expect(next.products).toEqual(current);
  });

  it("keeps stored dishes when the catalogue command rejects, and counts the active ones", () => {
    const stored = [product("dish-1", "Chicken Karahi"), product("dish-2", "Chicken White handi")];
    stored[1]!.is_active = false;
    const next = catalogAfterFailure([], { products: stored, source: "cache", message: null }, "UNIQUE constraint failed: products.barcode");
    expect(next.message).toBeNull();
    expect(next.products.map((row) => row.name)).toEqual(["Chicken Karahi", "Chicken White handi"]);
    expect(sellableProductCount(stored)).toBe(1);
    expect(catalogAfterFailure([], null, "database is locked").message).toBe("database is locked");
  });

  it("accepts a successful empty catalogue", () => {
    const next = mergeCatalog([product("real-1", "Basmati Rice 5kg")], {
      products: [],
      source: "api",
      message: null,
    });
    expect(next.products).toEqual([]);
    expect(next.source).toBe("api");
  });
});
