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
  it("names a restaurant or cafe instead of pharmacy", () => {
    expect(inventoryConnectionNotice("restaurant")).toContain("Restaurant changes");
    expect(inventoryConnectionNotice("restaurant")).not.toContain("pharmacy");
    expect(inventoryConnectionNotice("cafe")).toContain("Cafe changes");
    expect(inventoryConnectionNotice("cafe")).not.toContain("pharmacy");
  });

  it("keeps pharmacy lot actions on a pharmacy register", () => {
    expect(inventoryConnectionNotice("pharmacy")).toContain("pharmacy lot actions");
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
