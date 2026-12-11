import type { TableFilter } from "../../../components/DataTable";
import type { RecipeFilters } from "./recipeMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function recipeTableFilters(
  filters: RecipeFilters,
  onChange: (next: RecipeFilters) => void,
): TableFilter[] {
  return [
    {
      id: "yield",
      label: "Yield",
      value: filters.yield,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, yield: value as RecipeFilters["yield"] }),
      options: [
        { value: "all", label: "All yields" },
        { value: "portions", label: "Portions" },
        { value: "weight", label: "By weight" },
      ],
    },
    {
      id: "cost",
      label: "Cost",
      value: filters.cost,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, cost: value as RecipeFilters["cost"] }),
      options: [
        { value: "all", label: "All costs" },
        { value: "known", label: "Authoritative cost" },
        { value: "estimated", label: "Estimated / incomplete" },
      ],
    },
  ];
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function RecipeFilterDrawer() {
  return null;
}
