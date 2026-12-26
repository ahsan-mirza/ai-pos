import { beforeEach, describe, expect, it, vi } from "vitest";

const cachedProducts = vi.fn();
const refreshProducts = vi.fn();

vi.mock("../../lib/tauri", () => ({
  inTauri: () => true,
  cachedProducts: () => cachedProducts(),
  refreshProducts: () => refreshProducts(),
}));

describe("catalogue local reads", () => {
  beforeEach(() => {
    cachedProducts.mockReset();
    refreshProducts.mockReset();
  });

  it("paints SQLite products without refresh_products when the cache has rows", async () => {
    cachedProducts.mockResolvedValue([
      { id: "real-1", sku: "RICE", name: "Basmati Rice 5kg", price_cents: 100, currency: "AED", stock_quantity: 1, is_active: true },
    ]);
    const { loadCatalog } = await import("./catalog");
    const catalog = await loadCatalog();
    expect(catalog.products.map((row) => row.name)).toContain("Basmati Rice 5kg");
    expect(refreshProducts).not.toHaveBeenCalled();
  });

  it("does not start a 5s catalogue revision poll", async () => {
    const catalog = await import("./catalog");
    expect("readCatalogRevision" in catalog).toBe(false);
  });
});
