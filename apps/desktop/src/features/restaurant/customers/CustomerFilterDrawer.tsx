import type { TableFilter } from "../../../components/DataTable";

export type CustomerTypeFilter = "all" | "WHOLESALE" | "RETAIL";

export function customerTableFilters(
  type: CustomerTypeFilter,
  inactive: boolean,
  onType: (value: CustomerTypeFilter) => void,
  onInactive: (value: boolean) => void,
): TableFilter[] {
  return [
    {
      id: "type",
      label: "Customer type",
      value: type,
      clearedValue: "all",
      onChange: (value) => onType(value as CustomerTypeFilter),
      options: [
        { value: "all", label: "All" },
        { value: "WHOLESALE", label: "Wholesale" },
        { value: "RETAIL", label: "Retail" },
      ],
    },
    {
      id: "inactive",
      label: "Show inactive",
      kind: "toggle",
      value: inactive ? "true" : "false",
      clearedValue: "false",
      onChange: (value) => onInactive(value === "true"),
    },
  ];
}

/** Filters render through shared DataTable FilterDrawer. */
export function CustomerFilterDrawer() {
  return null;
}
