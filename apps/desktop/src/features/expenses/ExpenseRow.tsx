import { formatMoney, type Expense } from "@ai-pos/shared-types";
import { ExpenseCategoryBadge } from "./ExpenseCategoryBadge";
import { ExpensePaymentSourceBadge } from "./ExpensePaymentSourceBadge";

export function ExpenseWhenCell({ spentOn }: { spentOn: string }) {
  return <span className="tabular-nums text-zinc-600 dark:text-zinc-300">{spentOn}</span>;
}

export function ExpenseIdentity({ expense, onOpen }: { expense: Expense; onOpen: () => void }) {
  return (
    <button type="button" className="min-w-0 text-left" onClick={onOpen}>
      <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{expense.description}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
        <ExpenseCategoryBadge label={expense.category_name || expense.category} />
        <span className="font-mono">{expense.number}</span>
        {expense.has_bill ? <span>· bill</span> : null}
        {expense.status === "VOID" ? <span className="text-red-600">· void</span> : null}
      </span>
    </button>
  );
}

export function ExpenseSupplierCell({ expense }: { expense: Expense }) {
  return (
    <span className="block truncate text-sm text-zinc-700 dark:text-zinc-200">
      {expense.supplier_name || expense.payee || "—"}
    </span>
  );
}

export function ExpenseVatCell({ expense, currency }: { expense: Expense; currency: string }) {
  return (
    <span className="block text-right">
      <span className="tabular-nums">{formatMoney(expense.tax_cents, currency)}</span>
      {expense.tax_cents > 0 ? (
        <span className="block text-[11px] text-zinc-500">
          {expense.recoverable_tax_cents ? "recoverable" : "no tax invoice"}
        </span>
      ) : null}
    </span>
  );
}

export function ExpenseTotalCell({ expense, currency }: { expense: Expense; currency: string }) {
  return <span className="font-semibold tabular-nums">{formatMoney(expense.total_cents, currency)}</span>;
}

export function ExpensePaidFromCell({ expense }: { expense: Expense }) {
  return <ExpensePaymentSourceBadge paidFrom={expense.paid_from} />;
}
