import type { LucideIcon } from "lucide-react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { expenseIconWell, expenseInputClass } from "./fieldStyles";

export function ExpenseLabeledField({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
      {error ? (
        <span role="alert" className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-zinc-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function ExpenseIconInput({
  id,
  icon: Icon,
  invalid,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  icon: LucideIcon;
  invalid?: boolean;
}) {
  return (
    <span className="relative block">
      <span className={expenseIconWell}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <input id={id} className={`${expenseInputClass(invalid)} ${className}`} {...props} />
    </span>
  );
}
