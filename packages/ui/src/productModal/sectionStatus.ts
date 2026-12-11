import type { ProductSectionNavItem, ProductSectionStatus } from "./types";

const FIELD_SECTION: Record<string, string> = {
  category: "product-section-catalog",
  name: "product-section-product",
  price: "product-section-product",
  sku: "product-section-product",
  barcode: "product-section-product",
  minimumAge: "product-section-product",
  weighed: "product-section-product",
  plu: "product-section-product",
  store: "product-section-stock",
  opening: "product-section-stock",
  reorder: "product-section-stock",
  portions: "product-section-pricing",
  recipe: "product-section-recipe",
  modifiers: "product-section-modifiers",
};

/** Maps field errors onto product form section ids for nav badges and jump targets. */
export function sectionIdForField(field: string): string {
  return FIELD_SECTION[field] ?? "product-section-product";
}

export function buildProductSectionNav(
  sections: readonly { id: string; label: string }[],
  options: {
    activeId: string;
    errorFields?: readonly string[];
    completedIds?: readonly string[];
  },
): ProductSectionNavItem[] {
  const errorSections = new Set((options.errorFields ?? []).map(sectionIdForField));
  const completed = new Set(options.completedIds ?? []);
  return sections.map((section) => {
    let status: ProductSectionStatus = "idle";
    if (errorSections.has(section.id)) status = "error";
    else if (section.id === options.activeId) status = "current";
    else if (completed.has(section.id)) status = "complete";
    return { id: section.id, label: section.label, status };
  });
}
