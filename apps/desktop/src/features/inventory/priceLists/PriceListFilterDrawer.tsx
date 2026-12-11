import { PRICE_LIST_SCOPE_LABELS, type PriceListScope } from "@ai-pos/shared-types";
import type { TableFilter } from "../../../components/DataTable";
import type { PriceListFilters, PriceListStatusFilter } from "./priceListMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function priceListTableFilters(
  filters: PriceListFilters,
  options: {
    stores: readonly { id: string; name: string }[];
    groups: readonly { id: string; name: string }[];
  },
  onChange: (next: PriceListFilters) => void,
): TableFilter[] {
  const scopes = Object.keys(PRICE_LIST_SCOPE_LABELS) as PriceListScope[];
  const result: TableFilter[] = [
    {
      id: "scope",
      label: "Type",
      value: filters.scope,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, scope: value as PriceListFilters["scope"] }),
      options: [
        { value: "all", label: "All types" },
        ...scopes.map((value) => ({ value, label: PRICE_LIST_SCOPE_LABELS[value] })),
      ],
    },
    {
      id: "status",
      label: "Status",
      value: filters.status,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, status: value as PriceListStatusFilter }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "active", label: "Active" },
        { value: "scheduled", label: "Scheduled" },
        { value: "expired", label: "Expired" },
        { value: "inactive", label: "Inactive" },
        { value: "off", label: "Off" },
      ],
    },
    {
      id: "validFrom",
      label: "Valid from",
      value: filters.validFrom,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, validFrom: value }),
      kind: "date",
    },
    {
      id: "validTo",
      label: "Valid to",
      value: filters.validTo,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, validTo: value }),
      kind: "date",
    },
  ];

  if (options.stores.length > 0) {
    result.push({
      id: "store",
      label: "Branch",
      value: filters.storeId,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, storeId: value }),
      options: [{ value: "", label: "All branches" }, ...options.stores.map((store) => ({ value: store.id, label: store.name }))],
    });
  }
  if (options.groups.length > 0) {
    result.push({
      id: "group",
      label: "Customer group",
      value: filters.groupId,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, groupId: value }),
      options: [{ value: "", label: "All groups" }, ...options.groups.map((group) => ({ value: group.id, label: group.name }))],
    });
  }

  return result;
}

export function PriceListFilterDrawer() {
  return null;
}
