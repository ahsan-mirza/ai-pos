import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Pencil, Trash2 } from "lucide-react";
import type { RecipeDetail } from "../api";

export function recipeRowActions({
  recipe,
  busy,
  online,
  canWrite,
  onEdit,
  onDelete,
}: {
  recipe: RecipeDetail;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onEdit: (recipe: RecipeDetail) => void;
  onDelete: (recipe: RecipeDetail) => void;
}): RowActionItem[] {
  if (!canWrite) return [];
  return [
    {
      id: "edit",
      label: "Edit",
      icon: Pencil,
      disabled: busy,
      onSelect: () => onEdit(recipe),
    },
    {
      id: "delete",
      label: "Delete",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onDelete(recipe),
    },
  ];
}

export function RecipeActionsMenu({ recipe, actions }: { recipe: RecipeDetail; actions: RowActionItem[] }) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={recipe.product_name} actions={actions} />;
}
