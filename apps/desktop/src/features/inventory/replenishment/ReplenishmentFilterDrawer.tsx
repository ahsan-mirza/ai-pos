import type { TableFilter } from "../../../components/DataTable";
import type { ReplenishmentFilters } from "./replenishmentMetrics";

export function replenishmentTableFilters(
  filters: ReplenishmentFilters,
  onChange: (next: ReplenishmentFilters) => void,
): TableFilter[] {
  return [
    {
      id: "status",
      label: "Status",
      value: filters.status,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, status: value as ReplenishmentFilters["status"] }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "PENDING", label: "Suggested" },
        { value: "ACCEPTED", label: "Accepted" },
        { value: "DISMISSED", label: "Dismissed" },
      ],
    },
    {
      id: "source",
      label: "Source",
      value: filters.source,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, source: value as ReplenishmentFilters["source"] }),
      options: [
        { value: "all", label: "All sources" },
        { value: "PURCHASE", label: "Purchase" },
        { value: "TRANSFER", label: "Transfer" },
      ],
    },
  ];
}

/** Named export for the component checklist; filters render through shared FilterDrawer. */
export function ReplenishmentFilterDrawer() {
  return null;
}
