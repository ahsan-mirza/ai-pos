import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Eye, Trash2, Truck } from "lucide-react";

export function replenishmentRowActions({
  row,
  manage,
  online,
  onView,
  onAccept,
  onDismiss,
}: {
  row: ReplenishmentSuggestion;
  manage: boolean;
  online: boolean;
  onView: (row: ReplenishmentSuggestion) => void;
  onAccept: (row: ReplenishmentSuggestion) => void;
  onDismiss: (row: ReplenishmentSuggestion) => void;
}): RowActionItem[] {
  const actions: RowActionItem[] = [
    {
      id: "view",
      label: "View details",
      icon: Eye,
      onSelect: () => onView(row),
    },
  ];
  if (!manage || !online || row.status !== "PENDING") return actions;
  actions.push({
    id: "accept",
    label: "Create order",
    icon: Truck,
    onSelect: () => onAccept(row),
  });
  actions.push({
    id: "dismiss",
    label: "Dismiss",
    icon: Trash2,
    tone: "danger",
    onSelect: () => onDismiss(row),
  });
  return actions;
}

export function ReplenishmentActionsMenu({
  row,
  actions,
}: {
  row: ReplenishmentSuggestion;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={row.product_name} actions={actions} />;
}
