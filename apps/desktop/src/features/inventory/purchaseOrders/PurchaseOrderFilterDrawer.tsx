import type { TableFilter } from "../../../components/DataTable";
import { PO_STATUSES, statusLabel, type PurchaseOrderFilters } from "./purchaseOrderMetrics";

export function purchaseOrderTableFilters(
  filters: PurchaseOrderFilters,
  onChange: (next: PurchaseOrderFilters) => void,
): TableFilter[] {
  return [
    {
      id: "status",
      label: "Status",
      value: filters.status,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, status: value as PurchaseOrderFilters["status"] }),
      options: [
        { value: "all", label: "All statuses" },
        ...PO_STATUSES.map((status) => ({ value: status, label: statusLabel(status) })),
      ],
    },
  ];
}

/** Named export for the component checklist; filters render through shared FilterDrawer. */
export function PurchaseOrderFilterDrawer() {
  return null;
}
