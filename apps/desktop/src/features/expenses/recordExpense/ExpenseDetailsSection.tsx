import type { ExpenseCategoryOption, ExpenseSupplier } from "@ai-pos/shared-types";
import { PencilLine, Tag } from "lucide-react";
import { ExpenseCategorySelector } from "./ExpenseCategorySelector";
import { ExpenseDateField } from "./ExpenseDateField";
import { ExpenseFormSection } from "./ExpenseFormSection";
import { ExpenseIconInput, ExpenseLabeledField } from "./ExpenseField";
import { ExpenseSupplierSelector } from "./ExpenseSupplierSelector";
import type { ExpenseField } from "../expenseForm";

export function ExpenseDetailsSection({
  categoryRows,
  category,
  spentOn,
  description,
  suppliers,
  supplierId,
  canAddSupplier,
  canCreateCategory,
  errors,
  onCategory,
  onCreateCategory,
  onSpentOn,
  onDescription,
  onSupplier,
  onClearSupplier,
  onCreateSupplier,
}: {
  categoryRows: readonly ExpenseCategoryOption[];
  category: string;
  spentOn: string;
  description: string;
  suppliers: readonly ExpenseSupplier[];
  supplierId: string;
  canAddSupplier: boolean;
  canCreateCategory: boolean;
  errors: Partial<Record<ExpenseField, string>>;
  onCategory: (id: string) => void;
  onCreateCategory: (name: string) => void;
  onSpentOn: (value: string) => void;
  onDescription: (value: string) => void;
  onSupplier: (supplier: ExpenseSupplier) => void;
  onClearSupplier: () => void;
  onCreateSupplier: (name: string) => void;
}) {
  return (
    <ExpenseFormSection icon={PencilLine} title="Expense Details">
      <div className="grid gap-3 sm:grid-cols-2">
        <ExpenseCategorySelector
          rows={categoryRows}
          value={category}
          error={errors.category}
          canCreate={canCreateCategory}
          onChange={onCategory}
          onCreate={onCreateCategory}
        />
        <ExpenseDateField value={spentOn} error={errors.spent_on} onChange={onSpentOn} />
      </div>
      <ExpenseLabeledField label="What for" required error={errors.description}>
        <ExpenseIconInput
          id="expense-description"
          icon={Tag}
          invalid={Boolean(errors.description)}
          maxLength={200}
          placeholder="DEWA bill, October"
          value={description}
          onChange={(event) => onDescription(event.target.value)}
        />
      </ExpenseLabeledField>
      <ExpenseSupplierSelector
        suppliers={suppliers}
        value={supplierId}
        error={errors.supplier}
        canAdd={canAddSupplier}
        onChange={onSupplier}
        onClear={onClearSupplier}
        onCreate={onCreateSupplier}
      />
    </ExpenseFormSection>
  );
}
