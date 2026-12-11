import type { TableFilter } from "../../../components/DataTable";
import type { BrandFilters } from "./brandMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function brandTableFilters(
  filters: BrandFilters,
  options: { itemLabel: string },
  onChange: (next: BrandFilters) => void,
): TableFilter[] {
  return [
    {
      id: "items",
      label: options.itemLabel,
      value: filters.items,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, items: value as BrandFilters["items"] }),
      options: [
        { value: "all", label: `All ${options.itemLabel.toLowerCase()}` },
        { value: "with", label: `With ${options.itemLabel.toLowerCase()}` },
        { value: "empty", label: "Empty" },
      ],
    },
  ];
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function BrandFilterDrawer() {
  return null;
}
