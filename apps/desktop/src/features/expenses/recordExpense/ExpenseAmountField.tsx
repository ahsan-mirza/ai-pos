import { Coins } from "lucide-react";
import { ExpenseIconInput, ExpenseLabeledField } from "./ExpenseField";

export function ExpenseAmountField({
  currency,
  value,
  error,
  onChange,
}: {
  currency: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <ExpenseLabeledField label="Total paid" required error={error}>
      <ExpenseIconInput
        id="expense-total"
        icon={Coins}
        invalid={Boolean(error)}
        inputMode="decimal"
        className="tabular-nums"
        placeholder={`e.g. ${currency} 100.00`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </ExpenseLabeledField>
  );
}
