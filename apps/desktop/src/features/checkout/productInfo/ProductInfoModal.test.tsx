import type { ProductUpsert } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/api", () => ({
  branchAvailability: vi.fn(async () => null),
  productCost: vi.fn(async () => null),
  productRecipe: vi.fn(async () => null),
}));

vi.mock("../../../lib/capabilities", async () => {
  const actual = await vi.importActual<typeof import("../../../lib/capabilities")>("../../../lib/capabilities");
  return {
    ...actual,
    useCapabilities: () => ({
      profile: "restaurant",
      enabled: new Set(),
      planned: new Set(),
      foodAndBeverage: true,
      modules: {},
      practice: false,
      policy: {},
      available: true,
    }),
  };
});

import { applyProfile, bindCapabilityTenant } from "../../../lib/capabilities";
import { ProductDetailsModal } from "../ProductDetailsModal";
import { ProductBarcodeField } from "./ProductBarcodeField";
import { ProductInfoFooter } from "./ProductInfoFooter";
import { ProductInfoHeader } from "./ProductInfoHeader";
import { ProductStatusBadges } from "./ProductStatusBadges";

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
  setTimeout,
});

function dish(extra: Partial<ProductUpsert> = {}): ProductUpsert {
  return {
    id: "daal",
    store_id: "store",
    sku: "",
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
    thumb_url: "https://acceptance.invalid/daal.png",
    ...extra,
  };
}

describe("Product Information modal redesign", () => {
  beforeEach(() => {
    memory.clear();
    bindCapabilityTenant({ tenantId: "product-info", environment: "test" });
    applyProfile({
      tenant_id: "product-info",
      environment: "test",
      business_profile: "restaurant",
      capabilities: [],
      entitlement_revision: 1,
    });
  });

  it("renders the redesigned shell with header, grid, inventory and footer", () => {
    const html = renderToStaticMarkup(
      <ProductDetailsModal
        product={dish()}
        variants={[]}
        currency="AED"
        online={false}
        storeId="store"
        permissions={[]}
        groups={[]}
        combos={[]}
        onClose={() => undefined}
      />,
    );
    expect(html).toContain('data-product-info-modal="redesign"');
    expect(html).toContain('data-product-info="header"');
    expect(html).toContain('data-product-info-grid="responsive"');
    expect(html).toContain('data-product-info="inventory"');
    expect(html).toContain('data-product-info="footer"');
    expect(html).toContain("Daal Channa");
    expect(html).toContain("Daal");
    expect(html).toContain("uppercase");
    expect(html).toContain("Selling Price");
    expect(html).toContain("Barcode");
    expect(html).toContain("2008344524679");
    expect(html).toContain("Standard VAT");
    expect(html).toContain("Made to order");
    expect(html).toContain("Stock tracking not applicable.");
    expect(html).toContain("This view does not change the order.");
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain("Active");
    expect(html).toContain("Not tracked");
    expect(html).toContain("max-w-xl");
  });

  it("clamps long product names and keeps inactive badge", () => {
    const long = "Signature Slow-Cooked Daal Channa With House Masala Butter And Special Garnish";
    const header = renderToStaticMarkup(
      <ProductInfoHeader
        category="Daal"
        title={long}
        imageSrc={null}
        menu
        onClose={() => undefined}
        badges={<ProductStatusBadges active={false} tone="untracked" />}
      />,
    );
    expect(header).toContain("line-clamp-2");
    expect(header).toContain(`title="${long}"`);
    expect(header).toContain("Inactive");
  });

  it("exposes barcode copy control for the canonical barcode", () => {
    const html = renderToStaticMarkup(<ProductBarcodeField barcode="2008344524679" />);
    expect(html).toContain('aria-label="Copy barcode"');
    expect(html).toContain("2008344524679");
    const empty = renderToStaticMarkup(<ProductBarcodeField barcode="" />);
    expect(empty).toContain("Not available");
    expect(empty).not.toContain('aria-label="Copy barcode"');
  });

  it("keeps the read-only footer message", () => {
    expect(renderToStaticMarkup(<ProductInfoFooter />)).toContain("This view does not change the order.");
  });
});
