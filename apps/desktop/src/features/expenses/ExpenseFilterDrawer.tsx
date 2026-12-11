import type { TableFilter } from "../../components/DataTable";
import { paidFromLabels, type ExpenseFilters } from "./expenseMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the toolbar. */
export function expenseTableFilters(
  filters: ExpenseFilters,
  categories: readonly { code: string; name: string }[],
  onChange: (next: ExpenseFilters) => void,
): TableFilter[] {
  return [
    {
      id: "category",
      label: "Category",
      value: filters.category || "all",
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, category: value === "all" ? "" : value }),
      options: [
        { value: "all", label: "All categories" },
        ...categories.map((row) => ({ value: row.code, label: row.name })),
      ],
    },
    {
      id: "paidFrom",
      label: "Paid from",
      value: filters.paidFrom || "all",
      clearedValue: "all",
      onChange: (value) =>
        onChange({ ...filters, paidFrom: value === "all" ? "" : (value as ExpenseFilters["paidFrom"]) }),
      options: [
        { value: "all", label: "All sources" },
        ...Object.entries(paidFromLabels).map(([value, label]) => ({ value, label })),
      ],
    },
    {
      id: "status",
      label: "Status",
      value: filters.status || "all",
      clearedValue: "all",
      onChange: (value) =>
        onChange({ ...filters, status: value === "all" ? "" : (value as ExpenseFilters["status"]) }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "RECORDED", label: "Recorded" },
        { value: "VOID", label: "Void" },
      ],
    },
  ];
}

/** Named export for the component checklist; filters render through shared FilterDrawer. */
export function ExpenseFilterDrawer() {
  return null;
}
