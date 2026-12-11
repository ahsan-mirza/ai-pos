import type { Customer, CustomerStatement } from "@ai-pos/shared-types";
import { RefreshCw } from "lucide-react";
import { canClearBalance } from "../balanceSettlement";
import { CustomerFinancialSummary } from "./CustomerFinancialSummary";
import { CustomerLedger } from "./CustomerLedger";
import { CustomerOpenInvoices } from "./CustomerOpenInvoices";

export function CustomerDetailsPanel({
  selected,
  statement,
  currency,
  busy,
  notice,
  onClearBalance,
}: {
  selected: Customer;
  statement: CustomerStatement;
  currency: string;
  busy?: boolean;
  notice?: string | null;
  onClearBalance: () => void;
}) {
  const outstanding = statement.customer.current_balance_cents;
  const typeLabel = statement.customer.customer_type === "WHOLESALE" ? "Wholesale" : "Retail";

  return (
    <aside
      className="flex max-h-[46vh] w-full min-w-0 flex-col overflow-hidden border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:max-h-none lg:w-[23rem] lg:border-s lg:border-t-0"
      data-customers="details-panel"
    >
      <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-4 pb-3 pt-4 dark:border-zinc-800">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-zinc-900 dark:text-zinc-50">
            {statement.customer.company_name ?? statement.customer.name}
          </h2>
          <p className="mt-0.5 truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">{statement.customer.code}</p>
          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
            {statement.customer.phone ?? "No mobile"} · {typeLabel}
            {statement.customer.is_active ? "" : " · Inactive"}
          </p>
        </div>
        <button
          type="button"
          disabled={!canClearBalance(outstanding) || busy}
          onClick={onClearBalance}
          className="box-border inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          title="Record an authorized payment against the outstanding balance"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear balance
        </button>
      </div>
      <div className="mx-4 mt-3">
        <CustomerFinancialSummary statement={statement} currency={currency} />
      </div>
      {notice ? (
        <p className="mx-4 mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </p>
      ) : null}
      <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-auto px-4 pb-4">
        <CustomerOpenInvoices statement={statement} currency={currency} />
        <CustomerLedger statement={statement} currency={currency} />
      </div>
      <span className="sr-only">{selected.id}</span>
    </aside>
  );
}
