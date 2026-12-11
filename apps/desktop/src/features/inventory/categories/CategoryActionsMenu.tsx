import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { FolderPlus, Pencil, Power, Trash2 } from "lucide-react";
import type { CategoryRow } from "../api";

export function categoryRowActions({
  category,
  busy,
  online,
  canWrite,
  onEdit,
  onAddSub,
  onToggleActive,
  onDelete,
}: {
  category: CategoryRow;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onEdit: (category: CategoryRow) => void;
  onAddSub: (category: CategoryRow) => void;
  onToggleActive: (category: CategoryRow) => void;
  onDelete: (category: CategoryRow) => void;
}): RowActionItem[] {
  if (!canWrite) return [];
  return [
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: busy,
      onSelect: () => onEdit(category),
    },
    {
      id: "add-sub",
      label: "Add sub-category",
      icon: FolderPlus,
      disabled: !online || busy,
      onSelect: () => onAddSub(category),
    },
    {
      id: "active",
      label: category.is_active === false ? "Activate" : "Deactivate",
      icon: Power,
      disabled: !online || busy,
      onSelect: () => onToggleActive(category),
    },
    {
      id: "delete",
      label: "Delete",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onDelete(category),
    },
  ];
}

export function CategoryActionsMenu({
  category,
  actions,
}: {
  category: CategoryRow;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={category.name} actions={actions} />;
}
