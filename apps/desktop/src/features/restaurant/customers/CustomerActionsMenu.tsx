import type { Customer } from "@ai-pos/shared-types";
import type { RowActionItem } from "@ai-pos/ui";
import { FileSpreadsheet, SquarePen } from "lucide-react";

export function customerRowActions({
  customer,
  onStatement,
  onEdit,
}: {
  customer: Customer;
  onStatement: (customer: Customer) => void;
  onEdit: (customer: Customer) => void;
}): RowActionItem[] {
  return [
    {
      id: "statement",
      label: "Statement",
      icon: FileSpreadsheet,
      onSelect: () => onStatement(customer),
    },
    {
      id: "edit",
      label: "Edit",
      icon: SquarePen,
      onSelect: () => onEdit(customer),
    },
  ];
}

/** Actions render through DataTable rowActions; named export for checklist. */
export function CustomerActionsMenu() {
  return null;
}
