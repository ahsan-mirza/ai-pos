import { describe, expect, it } from "vitest";
import { inventoryApi } from "./api";

describe("inventoryApi parity surface", () => {
  it("exposes price list methods", () => {
    expect(typeof inventoryApi.priceList).toBe("function");
    expect(typeof inventoryApi.priceLists).toBe("function");
    expect(typeof inventoryApi.createPriceList).toBe("function");
    expect(typeof inventoryApi.updatePriceList).toBe("function");
    expect(typeof inventoryApi.deletePriceList).toBe("function");
    expect(typeof inventoryApi.putPriceListItems).toBe("function");
    expect(typeof inventoryApi.importPriceListCsv).toBe("function");
    expect(typeof inventoryApi.exportPriceListCsv).toBe("function");
    expect(typeof inventoryApi.priceListGroups).toBe("function");
    expect(typeof inventoryApi.createPriceListGroup).toBe("function");
    expect(typeof inventoryApi.updatePriceListGroup).toBe("function");
    expect(typeof inventoryApi.priceListCustomers).toBe("function");
  });

  it("exposes price change methods", () => {
    expect(typeof inventoryApi.priceChanges).toBe("function");
    expect(typeof inventoryApi.priceChange).toBe("function");
    expect(typeof inventoryApi.createPriceChange).toBe("function");
    expect(typeof inventoryApi.cancelPriceChange).toBe("function");
    expect(typeof inventoryApi.applyPriceChange).toBe("function");
  });

  it("exposes recipe methods", () => {
    expect(typeof inventoryApi.recipes).toBe("function");
    expect(typeof inventoryApi.previewRecipe).toBe("function");
    expect(typeof inventoryApi.saveRecipe).toBe("function");
    expect(typeof inventoryApi.deleteRecipe).toBe("function");
  });

  it("exposes unit and sub-category methods", () => {
    expect(typeof inventoryApi.updateUnit).toBe("function");
    expect(typeof inventoryApi.deleteUnit).toBe("function");
    expect(typeof inventoryApi.createSubCategory).toBe("function");
    expect(typeof inventoryApi.updateSubCategory).toBe("function");
    expect(typeof inventoryApi.deleteSubCategory).toBe("function");
    expect(typeof inventoryApi.assignedCategoryModels).toBe("function");
    expect(typeof inventoryApi.moveAndDeleteCategory).toBe("function");
  });

  it("exposes pricing and serialized transfer ship", () => {
    expect(typeof inventoryApi.pricing).toBe("function");
    expect(typeof inventoryApi.updatePrice).toBe("function");
    expect(typeof inventoryApi.bulkUpdatePrices).toBe("function");
    expect(typeof inventoryApi.shipTransfer).toBe("function");
  });

  it("exposes stock ledger methods without a second stock store", () => {
    expect(typeof inventoryApi.stock).toBe("function");
    expect(typeof inventoryApi.adjust).toBe("function");
    expect(typeof inventoryApi.movements).toBe("function");
  });
});

