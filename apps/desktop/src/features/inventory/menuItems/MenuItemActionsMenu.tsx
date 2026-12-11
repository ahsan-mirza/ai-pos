import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Copy, Pencil, Power, Trash2 } from "lucide-react";
import type { ProductRow } from "../api";

export function menuItemRowActions({
  product,
  busy,
  online,
  canWrite,
  onEdit,
  onToggleActive,
  onDelete,
  onDuplicate,
}: {
  product: ProductRow;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onEdit: (product: ProductRow) => void;
  onToggleActive: (product: ProductRow) => void;
  onDelete: (product: ProductRow) => void;
  onDuplicate?: (product: ProductRow) => void;
}): RowActionItem[] {
  if (!canWrite) return [];
  const actions: RowActionItem[] = [
    {
      id: "active",
      label: product.is_active === false ? "Activate" : "Deactivate",
      icon: Power,
      disabled: !online || busy,
      onSelect: () => onToggleActive(product),
    },
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: busy,
      onSelect: () => onEdit(product),
    },
  ];
  if (onDuplicate) {
    actions.push({
      id: "duplicate",
      label: "Duplicate",
      icon: Copy,
      disabled: !online || busy,
      onSelect: () => onDuplicate(product),
    });
  }
  actions.push({
    id: "delete",
    label: "Delete",
    icon: Trash2,
    tone: "danger",
    disabled: !online || busy,
    onSelect: () => onDelete(product),
  });
  return actions;
}

export function MenuItemActionsMenu({
  product,
  actions,
}: {
  product: ProductRow;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={product.name} actions={actions} />;
}
