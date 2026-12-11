import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Pencil, Power, Trash2 } from "lucide-react";
import type { UnitRow } from "../api";

export function unitRowActions({
  unit,
  busy,
  online,
  canWrite,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  unit: UnitRow;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onEdit: (unit: UnitRow) => void;
  onToggleActive: (unit: UnitRow) => void;
  onDelete: (unit: UnitRow) => void;
}): RowActionItem[] {
  if (!canWrite || unit.is_system || !unit.id) return [];
  return [
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: busy,
      onSelect: () => onEdit(unit),
    },
    {
      id: "active",
      label: unit.is_active ? "Deactivate" : "Activate",
      icon: Power,
      disabled: !online || busy,
      onSelect: () => onToggleActive(unit),
    },
    {
      id: "delete",
      label: "Delete",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onDelete(unit),
    },
  ];
}

export function UnitActionsMenu({ unit, actions }: { unit: UnitRow; actions: RowActionItem[] }) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={unit.name} actions={actions} />;
}
