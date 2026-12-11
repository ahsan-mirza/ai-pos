import type { TableFilter } from "../../../components/DataTable";
import type { UnitFilters } from "./unitMetrics";

export function unitTableFilters(
  filters: UnitFilters,
  onChange: (next: UnitFilters) => void,
): TableFilter[] {
  return [
    {
      id: "activity",
      label: "Status",
      value: filters.activity,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, activity: value as UnitFilters["activity"] }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
        { value: "system", label: "System" },
      ],
    },
    {
      id: "usage",
      label: "Products",
      value: filters.usage,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, usage: value as UnitFilters["usage"] }),
      options: [
        { value: "all", label: "All products" },
        { value: "with", label: "Used by products" },
        { value: "empty", label: "Unused" },
      ],
    },
  ];
}

export function UnitFilterDrawer() {
  return null;
}
