import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Pencil, Trash2 } from "lucide-react";
import type { BrandRow } from "../api";

export function brandRowActions({
  brand,
  busy,
  online,
  canWrite,
  onEdit,
  onDelete,
}: {
  brand: BrandRow;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onEdit: (brand: BrandRow) => void;
  onDelete: (brand: BrandRow) => void;
}): RowActionItem[] {
  if (!canWrite) return [];
  return [
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: busy,
      onSelect: () => onEdit(brand),
    },
    {
      id: "delete",
      label: "Delete",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onDelete(brand),
    },
  ];
}

export function BrandActionsMenu({ brand, actions }: { brand: BrandRow; actions: RowActionItem[] }) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={brand.name} actions={actions} />;
}
