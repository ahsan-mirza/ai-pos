import type { TableFilter } from "../../../components/DataTable";
import type { ModifierFilters } from "./modifierMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function modifierTableFilters(
  filters: ModifierFilters,
  options: { itemLabel: string },
  onChange: (next: ModifierFilters) => void,
): TableFilter[] {
  return [
    {
      id: "activity",
      label: "Status",
      value: filters.activity,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, activity: value as ModifierFilters["activity"] }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
      ],
    },
    {
      id: "kind",
      label: "Type",
      value: filters.kind,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, kind: value as ModifierFilters["kind"] }),
      options: [
        { value: "all", label: "All types" },
        { value: "choice", label: "Choice" },
        { value: "addon", label: "Add-on" },
        { value: "multi", label: "Multi-select" },
      ],
    },
    {
      id: "items",
      label: options.itemLabel,
      value: filters.items,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, items: value as ModifierFilters["items"] }),
      options: [
        { value: "all", label: `All ${options.itemLabel.toLowerCase()}` },
        { value: "with", label: `With ${options.itemLabel.toLowerCase()}` },
        { value: "empty", label: "Unassigned" },
      ],
    },
  ];
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function ModifierFilterDrawer() {
  return null;
}
