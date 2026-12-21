import { FileText } from "lucide-react";
import { ExpenseIconInput, ExpenseLabeledField } from "./ExpenseField";

export function ExpenseReferenceField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ExpenseLabeledField label="Reference (optional)">
      <ExpenseIconInput
        icon={FileText}
        maxLength={64}
        placeholder="e.g. Invoice No., Ref., or Transaction ID"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </ExpenseLabeledField>
  );
}
