import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductFormSection } from "./ProductFormSection";
import { ProductLiveSummary } from "./ProductLiveSummary";
import { ProductModalHeader } from "./ProductModalHeader";
import { ProductSectionNavigation } from "./ProductSectionNavigation";
import { ProductValidationSummary } from "./ProductValidationSummary";
import { buildProductSectionNav, sectionIdForField } from "./sectionStatus";

describe("product modal chrome", () => {
  it("renders header draft chip and close", () => {
    const html = renderToStaticMarkup(
      <ProductModalHeader title="New menu item" subtitle="Shared catalogue" stateLabel="Draft" onClose={() => undefined} />,
    );
    expect(html).toContain('data-product-modal="header"');
    expect(html).toContain("New menu item");
    expect(html).toContain("Draft");
    expect(html).toContain('aria-label="Close"');
  });

  it("marks current, complete and error section nav states", () => {
    const sections = buildProductSectionNav(
      [
        { id: "product-section-photos", label: "Photos" },
        { id: "product-section-catalog", label: "Catalog" },
        { id: "product-section-product", label: "Product" },
      ],
      {
        activeId: "product-section-catalog",
        completedIds: ["product-section-photos"],
        errorFields: ["name"],
      },
    );
    expect(sections[0]?.status).toBe("complete");
    expect(sections[1]?.status).toBe("current");
    expect(sections[2]?.status).toBe("error");
    expect(sectionIdForField("name")).toBe("product-section-product");

    const html = renderToStaticMarkup(
      <ProductSectionNavigation sections={sections} activeId="product-section-catalog" onSelect={() => undefined} />,
    );
    expect(html).toContain('data-product-modal="section-nav"');
    expect(html).toContain("Photos");
    expect(html).toContain('aria-current="step"');
  });

  it("renders live summary and validation jump list", () => {
    const summary = renderToStaticMarkup(
      <ProductLiveSummary
        model={{
          title: "Daal Channa",
          category: "Daal",
          priceLabel: "AED 5.00",
          portionCount: 2,
          recipeLabel: "Yes",
          statusLabel: "Active",
          statusTone: "success",
          branchLabel: "All branches",
        }}
      />,
    );
    expect(summary).toContain('data-product-modal="live-summary"');
    expect(summary).toContain("Daal Channa");
    expect(summary).toContain("AED 5.00");
    expect(summary).toContain("All branches");

    const validation = renderToStaticMarkup(
      <ProductValidationSummary
        issues={[{ id: "name", sectionId: "product-section-product", message: "Name is required." }]}
        onSelect={() => undefined}
      />,
    );
    expect(validation).toContain('data-product-modal="validation-summary"');
    expect(validation).toContain("Name is required.");

    const section = renderToStaticMarkup(
      <ProductFormSection id="product-section-photos" title="Photos">
        <span>dropzone</span>
      </ProductFormSection>,
    );
    expect(section).toContain('data-product-section="product-section-photos"');
    expect(section).toContain("dropzone");
  });
});
