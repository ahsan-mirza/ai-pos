import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BrandRow } from "../api";
import { BrandLogo } from "./BrandLogo";
import { BrandsPageHeader } from "./BrandsPageHeader";
import { BrandRowIdentity } from "./BrandRow";
import { BrandStatusBadge } from "./BrandStatusBadge";
import {
  EMPTY_BRAND_FILTERS,
  brandDependencyCount,
  brandInitials,
  brandPageCopy,
  brandsApplicable,
  brandsForActiveProfile,
  filterBrands,
  showsBrandModels,
} from "./brandMetrics";

const apple = {
  id: "brand-apple",
  name: "Apple",
  code: "BR-APL",
  description: "Apple Inc. consumer electronics.",
  product_count: 48,
  model_count: 12,
  created_at: "2026-01-20T10:24:00Z",
  sub_category_ids: [],
} as BrandRow;

const orphan = {
  id: "brand-orphan",
  name: "Unused Co",
  code: "BR-UNU",
  description: "",
  product_count: 0,
  model_count: 0,
  created_at: "2026-01-18T09:00:00Z",
  sub_category_ids: [],
} as BrandRow;

describe("brand profile scoping", () => {
  it("fails closed when the profile is unavailable or brands are not applicable", () => {
    expect(brandsForActiveProfile([apple], "electronics_wholesale", false)).toEqual([]);
    expect(brandsApplicable("pharmacy")).toBe(false);
    expect(brandsForActiveProfile([apple], "pharmacy", true)).toEqual([]);
    expect(brandsApplicable("not-a-profile")).toBe(false);
  });

  it("returns tenant brands for a verified applicable profile", () => {
    expect(brandsForActiveProfile([apple, orphan], "electronics_wholesale", true)).toHaveLength(2);
    expect(brandsApplicable("cafe")).toBe(true);
  });

  it("shows model counts only for electronics and fashion", () => {
    expect(showsBrandModels("electronics_wholesale")).toBe(true);
    expect(showsBrandModels("retail_fashion")).toBe(true);
    expect(showsBrandModels("cafe")).toBe(false);
    expect(showsBrandModels("grocery")).toBe(false);
  });
});

describe("brand filters and copy", () => {
  it("filters by search and item presence", () => {
    expect(filterBrands([apple, orphan], "apple", EMPTY_BRAND_FILTERS).map((row) => row.id)).toEqual(["brand-apple"]);
    expect(filterBrands([apple, orphan], "", { items: "empty" }).map((row) => row.id)).toEqual(["brand-orphan"]);
    expect(filterBrands([apple, orphan], "", { items: "with" }).map((row) => row.id)).toEqual(["brand-apple"]);
  });

  it("uses profile-aware copy and dependency counts", () => {
    expect(brandPageCopy("cafe", true).subtitle).toMatch(/ingredient/i);
    expect(brandPageCopy("electronics_wholesale", false).subtitle).toMatch(/manufacturer/i);
    expect(brandDependencyCount(apple)).toBe(60);
    expect(brandInitials("Apple")).toBe("AP");
    expect(brandInitials("Sony Group")).toBe("SG");
  });
});

describe("brand building blocks", () => {
  it("renders header, identity, logo initials and status badge", () => {
    expect(
      renderToStaticMarkup(
        <BrandsPageHeader
          title="Brands"
          subtitle="Manage product brands for easier organization and reporting."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Brand");
    expect(renderToStaticMarkup(<BrandRowIdentity brand={apple} />)).toContain("Apple");
    expect(renderToStaticMarkup(<BrandLogo name="Samsung" />)).toContain("SA");
    expect(renderToStaticMarkup(<BrandStatusBadge active />)).toContain("Active");
  });
});
