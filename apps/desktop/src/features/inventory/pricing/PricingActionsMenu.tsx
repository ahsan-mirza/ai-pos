import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { History, Pencil } from "lucide-react";
import type { PricingDisplayRow } from "../api";

export function pricingRowActions({
  row,
  canPrice,
  online,
  busy,
  onEdit,
  onHistory,
}: {
  row: PricingDisplayRow;
  canPrice: boolean;
  online: boolean;
  busy: boolean;
  onEdit: (row: PricingDisplayRow) => void;
  onHistory?: (row: PricingDisplayRow) => void;
}): RowActionItem[] {
  if (!canPrice) return [];
  const actions: RowActionItem[] = [
    {
      id: "edit",
      label: "Edit price",
      icon: Pencil,
      disabled: !online || busy,
      onSelect: () => onEdit(row),
    },
  ];
  if (onHistory) {
    actions.push({
      id: "history",
      label: "Price history",
      icon: History,
      disabled: busy,
      onSelect: () => onHistory(row),
    });
  }
  return actions;
}

export function PricingActionsMenu({
  row,
  actions,
}: {
  row: PricingDisplayRow;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={row.name} actions={actions} />;
}
