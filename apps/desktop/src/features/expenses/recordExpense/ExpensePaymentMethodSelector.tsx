import { formatMoney, type ExpensePaidFrom } from "@ai-pos/shared-types";
import { Banknote, Building2, CreditCard, type LucideIcon } from "lucide-react";
import { ExpenseFormSection } from "./ExpenseFormSection";
import { paidFromLabels } from "../expenseMetrics";

const ICONS: Record<ExpensePaidFrom, LucideIcon> = {
  PETTY_CASH: Banknote,
  BANK: Building2,
  CARD: CreditCard,
};

export function ExpensePaymentMethodSelector({
  currency,
  pettyCents,
  value,
  error,
  onChange,
}: {
  currency: string;
  pettyCents: number;
  value: ExpensePaidFrom | "";
  error?: string;
  onChange: (value: ExpensePaidFrom) => void;
}) {
  const options = (Object.keys(paidFromLabels) as ExpensePaidFrom[]).map((id) => ({
    id,
    label:
      id === "PETTY_CASH" ? `Petty Cash (${formatMoney(pettyCents, currency)})` : paidFromLabels[id],
    Icon: ICONS[id],
  }));

  return (
    <ExpenseFormSection icon={CreditCard} title="Payment Method">
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
      <div
        id="expense-paid_from"
        role="group"
        aria-label="Paid from"
        tabIndex={-1}
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {options.map(({ id, label, Icon }) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(id)}
              className={`box-border inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                selected
                  ? "border-primary bg-primary text-white shadow-sm shadow-primary/30"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </ExpenseFormSection>
  );
}
