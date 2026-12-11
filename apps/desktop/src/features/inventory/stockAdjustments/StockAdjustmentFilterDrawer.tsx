import { AdjustmentReason, adjustmentReasonLabels } from "@ai-pos/shared-types";
import type { TableFilter } from "../../../components/DataTable";
import type { AdjustmentFilters } from "./adjustmentMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function adjustmentTableFilters(
  filters: AdjustmentFilters,
  onChange: (next: AdjustmentFilters) => void,
): TableFilter[] {
  return [
    {
      id: "direction",
      label: "Type",
      value: filters.direction,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, direction: value as AdjustmentFilters["direction"] }),
      options: [
        { value: "all", label: "All types" },
        { value: "increase", label: "Increase" },
        { value: "decrease", label: "Decrease" },
      ],
    },
    {
      id: "reason",
      label: "Reason",
      value: filters.reason,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, reason: value as AdjustmentFilters["reason"] }),
      options: [
        { value: "all", label: "All reasons" },
        ...Object.values(AdjustmentReason).map((code) => ({
          value: code,
          label: adjustmentReasonLabels[code],
        })),
      ],
    },
  ];
}

/** Named export kept for the component checklist; filters render through shared FilterDrawer. */
export function StockAdjustmentFilterDrawer() {
  return null;
}
