import type { TableFilter } from "../../../components/DataTable";
import type { CategoryFilters } from "./categoryMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function categoryTableFilters(
  filters: CategoryFilters,
  options: { itemLabel: string },
  onChange: (next: CategoryFilters) => void,
): TableFilter[] {
  return [
    {
      id: "activity",
      label: "Status",
      value: filters.activity,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, activity: value as CategoryFilters["activity"] }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
      ],
    },
    {
      id: "items",
      label: options.itemLabel,
      value: filters.items,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, items: value as CategoryFilters["items"] }),
      options: [
        { value: "all", label: `All ${options.itemLabel.toLowerCase()}` },
        { value: "with", label: `With ${options.itemLabel.toLowerCase()}` },
        { value: "empty", label: "Empty" },
      ],
    },
  ];
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function CategoryFilterDrawer() {
  return null;
}
