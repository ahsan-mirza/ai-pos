import type { MenuPriceOption, ProductUpsert } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("framer-motion", async () => {
  const React = await import("react");
  return {
    motion: {
      span: ({ children, className }: { children?: import("react").ReactNode; className?: string }) =>
        React.createElement("span", { className }, children),
    },
    useReducedMotion: () => true,
  };
});

import { RegisterLayoutProvider } from "../../components/RegisterLayout";
import { applyProfile, bindCapabilityTenant } from "../../lib/capabilities";
import { ProductCard } from "./ProductCard";

const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => memory.clear(),
  key: () => null,
  get length() {
    return memory.size;
  },
};

vi.stubGlobal("localStorage", storage);
vi.stubGlobal("window", {
  localStorage: storage,
  matchMedia: () => ({ matches: true }),
});

function dish(extra: Partial<ProductUpsert> = {}): ProductUpsert {
  return {
    id: "daal",
    store_id: "store",
    sku: "",
    barcode: "281000000001",
    name: "Daal Channa",
    category: "Main Dish",
    price_cents: 500,
    currency: "AED",
    is_serialized: false,
    stock_quantity: 0,
    item_type: "MADE_TO_ORDER",
    is_stock_tracked: false,
    thumb_url: "https://acceptance.invalid/daal.png",
    ...extra,
  };
}

const portions: MenuPriceOption[] = [
  { id: "half", product_id: "daal", name: "Half", price_cents: 500, is_active: true, position: 0 },
  { id: "full", product_id: "daal", name: "Full", price_cents: 900, is_active: true, position: 1 },
];

let revision = 1;

function show(product: ProductUpsert, profile: "restaurant" | "cafe" | "grocery" = "restaurant"): string {
  bindCapabilityTenant({ tenantId: "menu-tile", environment: "test" });
  applyProfile({
    tenant_id: "menu-tile",
    environment: "test",
    business_profile: profile,
    capabilities: [],
    entitlement_revision: revision,
  });
  revision += 1;
  return renderToStaticMarkup(
    <RegisterLayoutProvider>
      <ul>
        <ProductCard
          hit={{ product, match: "text" }}
          preview={null}
          currency="AED"
          disabled={false}
          onSelect={() => undefined}
          onInfo={() => undefined}
          onCheckBranches={() => undefined}
        />
      </ul>
    </RegisterLayoutProvider>,
  );
}

describe("restaurant and cafe CatalogTile", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps Info on the photo and a solid Add control on a compact fluid card", () => {
    const html = show(dish());
    expect(html).toContain('data-catalog-tile="menu"');
    expect(html).toContain('data-menu-photo="thumb"');
    expect(html).toContain('data-menu-actions="add"');
    expect(html).toContain('data-menu-card-width="hug"');
    expect(html).toContain("w-max max-w-full");
    expect(html).toContain("w-40");
    expect(html).toContain('aria-label="Details for Daal Channa"');
    expect(html).toContain('aria-label="Add Daal Channa"');
    expect(html.indexOf('aria-label="Details for Daal Channa"')).toBeLessThan(html.indexOf('aria-label="Add Daal Channa"'));
    expect(html).toContain("absolute end-1 top-1");
    expect(html).toContain("h-[4.75rem] w-[4.75rem]");
    expect(html).toContain("rounded-xl");
    expect(html).toContain("h-10 w-10");
    expect(html).toContain("block w-full min-w-0 truncate");
  });

  it("keeps a long dish name truncatable without widening the card", () => {
    const long = "Signature Slow-Cooked Daal Channa With Special House Masala And Butter";
    const html = show(dish({ name: long }));
    expect(html).toContain(`title="${long}"`);
    expect(html).toContain("block w-full min-w-0 truncate");
    expect(html).toContain("w-40");
    expect(html).toContain(`aria-label="Add ${long}"`);
  });

  it("shows a single price for one-price dishes", () => {
    const html = show(dish({ price_cents: 500, price_options: undefined }));
    expect(html).toContain("Daal Channa");
    expect(html).toContain("Main Dish");
    expect(html).not.toContain("From AED");
    expect(html).toContain("5.00");
    expect(html).toContain("rounded-lg bg-primary/10");
  });

  it("shows the lowest portion price for multi-portion dishes without From", () => {
    const html = show(dish({ price_cents: 900, price_options: portions }));
    expect(html).not.toContain("From AED");
    expect(html).toContain("5.00");
    expect(html).not.toContain("9.00");
  });

  it("keeps grocery cards on the stock tile layout", () => {
    const html = show(
      dish({
        name: "Rice 1kg",
        category: "Grocery",
        price_cents: 450,
        stock_quantity: 12,
        is_stock_tracked: true,
        item_type: "PRE_PACKAGED",
      }),
      "grocery",
    );
    expect(html).not.toContain('data-catalog-tile="menu"');
    expect(html).toContain('aria-label="Details for Rice 1kg"');
    expect(html).toContain('aria-label="Add Rice 1kg"');
    expect(html).toContain("Branch stock");
  });
});
