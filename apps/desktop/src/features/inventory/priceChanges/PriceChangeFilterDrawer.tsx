import type { TableFilter } from "../../../components/DataTable";
import type { PriceChangeFilters } from "./priceChangeMetrics";

/** Builds FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function priceChangeTableFilters(
  filters: PriceChangeFilters,
  creators: readonly string[],
  onChange: (next: PriceChangeFilters) => void,
): TableFilter[] {
  const result: TableFilter[] = [
    {
      id: "status",
      label: "Status",
      value: filters.status,
      clearedValue: "ALL",
      onChange: (value) => onChange({ ...filters, status: value as PriceChangeFilters["status"] }),
      kind: "select",
      options: [
        { value: "ALL", label: "All statuses" },
        { value: "SCHEDULED", label: "Scheduled" },
        { value: "APPLIED", label: "Completed" },
        { value: "CANCELLED", label: "Cancelled" },
      ],
    },
  ];
  if (creators.length > 0) {
    result.push({
      id: "creator",
      label: "Created by",
      value: filters.creator,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, creator: value }),
      kind: "select",
      options: [{ value: "", label: "Anyone" }, ...creators.map((name) => ({ value: name, label: name }))],
    });
  }
  return result;
}
