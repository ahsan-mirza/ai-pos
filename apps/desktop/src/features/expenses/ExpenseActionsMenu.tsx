import type { Expense } from "@ai-pos/shared-types";
import { RowActionsMenu, type RowActionItem } from "../../components/DataTable";
import { Ban, Eye } from "lucide-react";

export function expenseRowActions(
  expense: Expense,
  handlers: {
    onView: (row: Expense) => void;
    onVoid: (row: Expense) => void;
  },
): RowActionItem[] {
  const actions: RowActionItem[] = [
    {
      id: "view",
      label: "View details",
      icon: Eye,
      onSelect: () => handlers.onView(expense),
    },
  ];
  if (expense.status === "RECORDED") {
    actions.push({
      id: "void",
      label: "Void expense",
      icon: Ban,
      tone: "danger",
      onSelect: () => handlers.onVoid(expense),
    });
  }
  return actions;
}

export function ExpenseActionsMenu({
  expense,
  onView,
  onVoid,
}: {
  expense: Expense;
  onView: (row: Expense) => void;
  onVoid: (row: Expense) => void;
}) {
  return <RowActionsMenu label={`Actions for ${expense.number}`} actions={expenseRowActions(expense, { onView, onVoid })} />;
}
