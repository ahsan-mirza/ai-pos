import type { ProductUpsert } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";
import { buildProductInfoFields, productIsTracked, sellingPriceLabel } from "./productInfoFields";
import { MISSING } from "./productInfoLabels";

function product(extra: Partial<ProductUpsert> = {}): ProductUpsert {
  return {
    id: "p1",
    store_id: "store",
    sku: "SKU-1",
    barcode: "2008344524679",
    name: "Daal Channa",
    category: "Daal",
    price_cents: 600,
    currency: "AED",
    is_serialized: false,
    stock_quantity: 0,
    item_type: "MADE_TO_ORDER",
    is_stock_tracked: false,
    tax_category: "STANDARD",
    price_includes_tax: false,
    sellable_units: ["PIECE"],
    ...extra,
  };
}

describe("productInfoFields", () => {
  it("builds restaurant fields with price, barcode, unit, tax, inclusive flag and type", () => {
    const fields = buildProductInfoFields({
      product: product(),
      variants: [],
      currency: "AED",
      profile: "restaurant",
    });
    const ids = fields.map((field) => field.id);
    expect(ids).toEqual(["selling_price", "barcode", "unit", "tax", "price_includes_tax", "type"]);
    expect(fields.find((field) => field.id === "selling_price")?.value).toContain("6.00");
    expect(fields.find((field) => field.id === "barcode")?.value).toBe("2008344524679");
    expect(fields.find((field) => field.id === "unit")?.value).toBe("Pieces");
    expect(fields.find((field) => field.id === "tax")?.value).toBe("Standard VAT");
    expect(fields.find((field) => field.id === "price_includes_tax")?.value).toBe("No");
    expect(fields.find((field) => field.id === "type")?.value).toBe("Made to order");
    expect(ids).not.toContain("brand");
    expect(ids).not.toContain("tracking");
    expect(ids).not.toContain("plu");
  });

  it("marks made-to-order dishes as untracked and missing barcodes as unavailable", () => {
    expect(productIsTracked(product())).toBe(false);
    const fields = buildProductInfoFields({
      product: product({ barcode: "  " }),
      variants: [],
      currency: "AED",
      profile: "cafe",
    });
    expect(fields.find((field) => field.id === "barcode")?.value).toBe(MISSING.available);
  });

  it("adds electronics brand, model and serial tracking when present", () => {
    const fields = buildProductInfoFields({
      product: product({
        name: "Galaxy",
        category: "Phones",
        item_type: "PRE_PACKAGED",
        is_stock_tracked: true,
        brand: "Samsung",
        model_number: "S24",
        is_serialized: true,
      }),
      variants: [],
      currency: "AED",
      profile: "electronics_wholesale",
    });
    const ids = fields.map((field) => field.id);
    expect(ids).toContain("brand");
    expect(ids).toContain("model");
    expect(ids).toContain("tracking");
    expect(ids).not.toContain("type");
    expect(fields.find((field) => field.id === "tracking")?.value).toBe("IMEI / serial");
  });

  it("adds grocery PLU and keeps tax fields", () => {
    const fields = buildProductInfoFields({
      product: product({
        name: "Apples",
        category: "Produce",
        item_type: undefined,
        is_stock_tracked: true,
        sold_by_weight: true,
        plu_code: "4011",
      }),
      variants: [],
      currency: "AED",
      profile: "grocery",
    });
    expect(fields.find((field) => field.id === "plu")?.value).toBe("4011");
    expect(fields.find((field) => field.id === "unit")?.value).toBe("Kilogram");
    expect(fields.find((field) => field.id === "selling_price")?.value).toContain("/kg");
  });

  it("adds fashion apparel attributes only for fashion profile", () => {
    const fashion = buildProductInfoFields({
      product: product({
        name: "Tee",
        category: "Tops",
        item_type: undefined,
        material: "Cotton",
        season: "SS26",
        gender: "unisex",
      }),
      variants: [],
      currency: "AED",
      profile: "retail_fashion",
    });
    expect(fashion.map((field) => field.id)).toEqual(
      expect.arrayContaining(["material", "season", "gender", "selling_price", "barcode"]),
    );
    expect(fashion.find((field) => field.id === "gender")?.value).toBe("unisex");
    const grocery = buildProductInfoFields({
      product: product({ material: "Cotton", season: "SS26" }),
      variants: [],
      currency: "AED",
      profile: "grocery",
    });
    expect(grocery.map((field) => field.id)).not.toContain("material");
    expect(grocery.map((field) => field.id)).not.toContain("season");
  });

  it("uses portion floor price and variant price ranges without inventing zeros", () => {
    expect(
      sellingPriceLabel(
        product({
          price_cents: 900,
          price_options: [
            { id: "a", product_id: "p1", name: "Half", price_cents: 500, is_active: true, position: 0 },
            { id: "b", product_id: "p1", name: "Full", price_cents: 900, is_active: true, position: 1 },
          ],
        }),
        [],
        "AED",
        false,
      ),
    ).toContain("5.00");
    expect(
      sellingPriceLabel(
        product(),
        [
          product({ id: "a", price_cents: 1000 }),
          product({ id: "b", price_cents: 1500 }),
        ],
        "AED",
        true,
      ),
    ).toMatch(/10\.00.*15\.00/);
  });

  it("shows Not configured when tax category is absent", () => {
    const fields = buildProductInfoFields({
      product: product({ tax_category: undefined }),
      variants: [],
      currency: "AED",
      profile: "restaurant",
    });
    expect(fields.find((field) => field.id === "tax")?.value).toBe(MISSING.configured);
  });

  it("includes authorized cost only for non-menu profiles", () => {
    const retail = buildProductInfoFields({
      product: product({ item_type: "PRE_PACKAGED", is_stock_tracked: true }),
      variants: [],
      currency: "AED",
      profile: "wholesale_retail",
      costCents: 250,
    });
    expect(retail.find((field) => field.id === "cost")?.value).toContain("2.50");
    const menu = buildProductInfoFields({
      product: product(),
      variants: [],
      currency: "AED",
      profile: "restaurant",
      costCents: 250,
    });
    expect(menu.map((field) => field.id)).not.toContain("cost");
  });
});
