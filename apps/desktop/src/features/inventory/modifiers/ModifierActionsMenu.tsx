import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import type { ModifierGroup } from "@ai-pos/shared-types";
import { Copy, Pencil, Power, Trash2 } from "lucide-react";

export function modifierRowActions({
  group,
  busy,
  online,
  canWrite,
  onEdit,
  onDuplicate,
  onToggleActive,
  onDelete,
}: {
  group: ModifierGroup;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onEdit: (group: ModifierGroup) => void;
  onDuplicate: (group: ModifierGroup) => void;
  onToggleActive: (group: ModifierGroup) => void;
  onDelete: (group: ModifierGroup) => void;
}): RowActionItem[] {
  if (!canWrite) return [];
  return [
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: busy,
      onSelect: () => onEdit(group),
    },
    {
      id: "duplicate",
      label: "Duplicate",
      icon: Copy,
      disabled: !online || busy,
      onSelect: () => onDuplicate(group),
    },
    {
      id: "active",
      label: group.is_active ? "Deactivate" : "Activate",
      icon: Power,
      disabled: !online || busy,
      onSelect: () => onToggleActive(group),
    },
    {
      id: "delete",
      label: "Delete",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onDelete(group),
    },
  ];
}

export function ModifierActionsMenu({ group, actions }: { group: ModifierGroup; actions: RowActionItem[] }) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={group.name} actions={actions} />;
}
