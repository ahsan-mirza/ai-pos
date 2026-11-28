import { profileSpec, type ProductUpsert } from "@ai-pos/shared-types";
import type { ProductRow } from "./api";

/** The offline inventory note names this register's business type. Pharmacy stays pharmacy. */
export function inventoryConnectionNotice(profile: string): string {
  const name = profileSpec(profile).label;
  const actions = profile === "pharmacy" ? "pharmacy lot actions" : `${name} changes`;
  return `Showing the products saved on this register until the server answers. Stock adjustments, receiving, counts, transfers and ${actions} need a live connection.`;
}

/** The menu already stored in SQLite, filtered the same way a short product search would be. */
export function localMenuRows(products: readonly ProductUpsert[], query: string): ProductRow[] {
  const needle = query.trim().toLowerCase();
  return products
    .filter((product) => {
      if (needle === "") return true;
      return `${product.name} ${product.sku} ${product.barcode ?? ""}`.toLowerCase().includes(needle);
    })
    .slice(0, 100)
    .map((product) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      barcode: product.barcode || null,
      price_cents: product.price_cents,
      is_active: product.is_active !== false,
      category: product.category,
      stock_quantity: product.stock_quantity,
    }));
}
