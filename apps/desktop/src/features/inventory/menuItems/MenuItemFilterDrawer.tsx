import type { TableFilter } from "../../../components/DataTable";
import type { MenuItemFilters } from "./menuItemMetrics";

/** Builds DataTable / FilterDrawer filter descriptors for Menu Items. Search stays in the toolbar. */
export function menuItemTableFilters(
  filters: MenuItemFilters,
  categories: readonly string[],
  options: { showRecipe: boolean; showPortions: boolean },
  onChange: (next: MenuItemFilters) => void,
): TableFilter[] {
  const result: TableFilter[] = [
    {
      id: "category",
      label: "Category",
      value: filters.category,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, category: value }),
      options: [
        { value: "", label: "All categories" },
        ...categories.map((name) => ({ value: name, label: name })),
      ],
    },
    {
      id: "activity",
      label: "Status",
      value: filters.activity,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, activity: value as MenuItemFilters["activity"] }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
      ],
    },
    {
      id: "availability",
      label: "Availability",
      value: filters.availability,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, availability: value as MenuItemFilters["availability"] }),
      options: [
        { value: "all", label: "All" },
        { value: "available", label: "Available to sell" },
        { value: "unavailable", label: "Unavailable" },
      ],
    },
  ];
  if (options.showPortions) {
    result.push({
      id: "portion",
      label: "Price",
      value: filters.portion,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, portion: value as MenuItemFilters["portion"] }),
      options: [
        { value: "all", label: "All prices" },
        { value: "single", label: "Single price" },
        { value: "portions", label: "Multiple portions" },
      ],
    });
  }
  if (options.showRecipe) {
    result.push({
      id: "recipe",
      label: "Recipe",
      value: filters.recipe,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, recipe: value as MenuItemFilters["recipe"] }),
      options: [
        { value: "all", label: "All items" },
        { value: "with", label: "With recipe" },
        { value: "without", label: "Without recipe" },
      ],
    });
  }
  return result;
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function MenuItemFilterDrawer() {
  return null;
}
