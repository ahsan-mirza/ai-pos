import { isBusinessProfile } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CategoryRow } from "../api";
import { CategoryPageHeader } from "./CategoryPageHeader";
import { CategoryStatusBadge } from "./CategoryStatusBadge";
import { CategoryRowIdentity } from "./CategoryRow";
import {
  EMPTY_CATEGORY_FILTERS,
  categoriesForActiveProfile,
  categoryPageCopy,
  destinationCategories,
  filterCategories,
} from "./categoryMetrics";

const burgers = {
  id: "cat-burgers",
  name: "Burgers",
  code: "BURGERS",
  description: "Burger varieties and combos",
  is_active: true,
  product_count: 18,
  created_at: "2025-01-20T10:14:00Z",
  sub_categories: [{ id: "sub-1", name: "Beef", code: "BEEF", product_count: 8 }],
} as CategoryRow;

const salads = {
  id: "cat-salads",
  name: "Salads",
  code: "SALADS",
  description: "Fresh and healthy options",
  is_active: false,
  product_count: 0,
  created_at: "2025-01-18T09:00:00Z",
  sub_categories: [],
} as CategoryRow;

describe("category profile scoping", () => {
  it("fails closed when the profile is unavailable or unknown", () => {
    expect(categoriesForActiveProfile([burgers], "cafe", false)).toEqual([]);
    expect(categoriesForActiveProfile([burgers], "not-a-profile", true)).toEqual([]);
    expect(isBusinessProfile("cafe")).toBe(true);
  });

  it("returns tenant categories for a verified active profile", () => {
    expect(categoriesForActiveProfile([burgers, salads], "cafe", true)).toHaveLength(2);
  });
});

describe("category filters and copy", () => {
  it("filters by search, status and item presence", () => {
    expect(filterCategories([burgers, salads], "burger", EMPTY_CATEGORY_FILTERS).map((row) => row.id)).toEqual([
      "cat-burgers",
    ]);
    expect(
      filterCategories([burgers, salads], "", { ...EMPTY_CATEGORY_FILTERS, activity: "inactive" }).map((row) => row.id),
    ).toEqual(["cat-salads"]);
    expect(
      filterCategories([burgers, salads], "", { ...EMPTY_CATEGORY_FILTERS, items: "with" }).map((row) => row.id),
    ).toEqual(["cat-burgers"]);
  });

  it("uses menu copy for FnB and product copy otherwise", () => {
    expect(categoryPageCopy("cafe", true).itemLabel).toBe("Menu Items");
    expect(categoryPageCopy("grocery", false).itemLabel).toBe("Products");
    expect(categoryPageCopy("pharmacy", false).title).toMatch(/Medicine/i);
  });

  it("excludes the source category from reassignment destinations", () => {
    expect(destinationCategories([burgers, salads], "cat-burgers").map((row) => row.id)).toEqual([]);
    expect(
      destinationCategories(
        [burgers, { ...salads, is_active: true }],
        "cat-burgers",
      ).map((row) => row.id),
    ).toEqual(["cat-salads"]);
  });
});

describe("category building blocks", () => {
  it("renders header, identity and status badges", () => {
    expect(
      renderToStaticMarkup(
        <CategoryPageHeader
          title="Categories"
          subtitle="Organize your menu items into categories for easier management and faster sales."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Category");
    expect(renderToStaticMarkup(<CategoryRowIdentity category={burgers} />)).toContain("Burgers");
    expect(renderToStaticMarkup(<CategoryStatusBadge active />)).toContain("Active");
    expect(renderToStaticMarkup(<CategoryStatusBadge active={false} />)).toContain("Inactive");
  });
});
