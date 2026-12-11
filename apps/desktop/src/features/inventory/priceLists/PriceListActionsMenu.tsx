import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Copy, Eye, Pencil, Power, Trash2 } from "lucide-react";
import type { PriceListRow } from "../api";

export function priceListRowActions({
  row,
  canManage,
  online,
  busy,
  onView,
  onEdit,
  onDuplicate,
  onToggleActive,
  onDelete,
}: {
  row: PriceListRow;
  canManage: boolean;
  online: boolean;
  busy: boolean;
  onView: (row: PriceListRow) => void;
  onEdit: (row: PriceListRow) => void;
  onDuplicate: (row: PriceListRow) => void;
  onToggleActive: (row: PriceListRow) => void;
  onDelete: (row: PriceListRow) => void;
}): RowActionItem[] {
  const actions: RowActionItem[] = [
    {
      id: "view",
      label: "View items",
      icon: Eye,
      disabled: busy,
      onSelect: () => onView(row),
    },
  ];
  if (!canManage) return actions;
  actions.push(
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: !online || busy,
      onSelect: () => onEdit(row),
    },
    {
      id: "duplicate",
      label: "Duplicate",
      icon: Copy,
      disabled: !online || busy,
      onSelect: () => onDuplicate(row),
    },
    {
      id: "toggle",
      label: row.is_active ? "Deactivate" : "Activate",
      icon: Power,
      disabled: !online || busy,
      onSelect: () => onToggleActive(row),
    },
    {
      id: "delete",
      label: "Delete",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onDelete(row),
    },
  );
  return actions;
}

export function PriceListActionsMenu({
  row,
  actions,
}: {
  row: PriceListRow;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={row.name} actions={actions} />;
}
