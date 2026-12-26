import { describe, expect, it } from "vitest";
import type { ProductUpsert } from "@ai-pos/shared-types";
import { inventoryConnectionNotice, localMenuRows } from "./localCatalog";

function product(name: string, sku: string): ProductUpsert {
  return {
    id: sku,
    store_id: "store",
    sku,
    barcode: "123",
    name,
    category: "Mains",
    price_cents: 1500,
    currency: "AED",
    is_serialized: false,
    stock_quantity: 4,
  } as ProductUpsert;
}

describe("inventory connection notice", () => {
  it("tells the register that local stock will sync", () => {
    expect(inventoryConnectionNotice("restaurant")).toBe("Using local stock. Changes will sync in the background.");
    expect(inventoryConnectionNotice("cafe")).not.toContain("live connection");
    expect(inventoryConnectionNotice("pharmacy")).not.toContain("pharmacy lot actions");
  });
});

describe("local menu rows", () => {
  it("lists the products already saved on the register", () => {
    const rows = localMenuRows([product("Chicken wrap", "WRAP"), product("Cappuccino", "CUP")], "");
    expect(rows.map((row) => row.name)).toEqual(["Chicken wrap", "Cappuccino"]);
    expect(rows[0]?.price_cents).toBe(1500);
  });

  it("matches a search against the saved names", () => {
    const rows = localMenuRows([product("Chicken wrap", "WRAP"), product("Cappuccino", "CUP")], "cap");
    expect(rows.map((row) => row.sku)).toEqual(["CUP"]);
  });
});
