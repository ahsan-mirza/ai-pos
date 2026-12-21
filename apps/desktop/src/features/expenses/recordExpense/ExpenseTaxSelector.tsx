import type { TaxCategory, TaxPolicy } from "@ai-pos/shared-types";
import { Percent } from "lucide-react";
import { expenseIconWell, expenseInputClass } from "./fieldStyles";
import { ExpenseLabeledField } from "./ExpenseField";

function standardLabel(policy: TaxPolicy): string {
  const rate = policy.standard_rate_bps;
  if (rate <= 0) return "Standard VAT included";
  const percent = rate / 100;
  const text = Number.isInteger(percent) ? String(percent) : String(Number(percent.toFixed(2)));
  return `${text}% VAT included`;
}

/** Country/business tax options from the live Business Pro tax policy — never hardcodes a rate. */
export function ExpenseTaxSelector({
  policy,
  value,
  onChange,
}: {
  policy: TaxPolicy;
  value: TaxCategory;
  onChange: (value: TaxCategory) => void;
}) {
  const options: { value: TaxCategory; label: string }[] = [
    { value: "STANDARD", label: standardLabel(policy) },
    { value: "ZERO", label: "Zero-rated" },
    { value: "EXEMPT", label: "Exempt / no VAT" },
  ];

  return (
    <ExpenseLabeledField label="VAT on it">
      <span className="relative block">
        <span className={expenseIconWell}>
          <Percent className="h-4 w-4" aria-hidden="true" />
        </span>
        <select
          className={expenseInputClass()}
          value={value}
          aria-label="VAT treatment"
          onChange={(event) => onChange(event.target.value as TaxCategory)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </span>
    </ExpenseLabeledField>
  );
}
