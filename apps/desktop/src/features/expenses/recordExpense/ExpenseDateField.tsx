import { AxizDatePicker } from "@ai-pos/ui";
import { expenseInputClass } from "./fieldStyles";
import { ExpenseLabeledField } from "./ExpenseField";

export function ExpenseDateField({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <ExpenseLabeledField label="Date" required error={error}>
      <AxizDatePicker
        id="expense-spent_on"
        aria-label="Expense date"
        leading
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={expenseInputClass(Boolean(error)).replace("pl-10", "pl-3")}
      />
    </ExpenseLabeledField>
  );
}
