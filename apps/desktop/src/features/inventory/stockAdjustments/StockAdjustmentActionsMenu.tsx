import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Eye } from "lucide-react";
import type { MovementRow } from "../api";

export function adjustmentRowActions({
  row,
  onView,
}: {
  row: MovementRow;
  onView: (row: MovementRow) => void;
}): RowActionItem[] {
  return [
    {
      id: "view",
      label: "View details",
      icon: Eye,
      onSelect: () => onView(row),
    },
  ];
}

export function StockAdjustmentActionsMenu({ row, actions }: { row: MovementRow; actions: RowActionItem[] }) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={row.product_name} actions={actions} />;
}
