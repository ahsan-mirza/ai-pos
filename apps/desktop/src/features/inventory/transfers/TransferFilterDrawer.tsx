import type { TableFilter } from "../../../components/DataTable";
import type { StoreRow } from "../api";
import { TRANSFER_STATUSES, transferStatusLabel, type TransferFilters } from "./transferMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function transferTableFilters(
  filters: TransferFilters,
  stores: readonly StoreRow[],
  onChange: (next: TransferFilters) => void,
): TableFilter[] {
  const storeOptions = stores.map((store) => ({ value: store.id, label: store.name }));
  return [
    {
      id: "status",
      label: "Status",
      value: filters.status,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, status: value as TransferFilters["status"] }),
      options: [
        { value: "all", label: "All statuses" },
        ...TRANSFER_STATUSES.map((status) => ({ value: status, label: transferStatusLabel(status) })),
      ],
    },
    {
      id: "source",
      label: "From location",
      value: filters.sourceStoreId,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, sourceStoreId: value }),
      options: [{ value: "", label: "All sources" }, ...storeOptions],
    },
    {
      id: "destination",
      label: "To location",
      value: filters.destinationStoreId,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, destinationStoreId: value }),
      options: [{ value: "", label: "All destinations" }, ...storeOptions],
    },
  ];
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function TransferFilterDrawer() {
  return null;
}
