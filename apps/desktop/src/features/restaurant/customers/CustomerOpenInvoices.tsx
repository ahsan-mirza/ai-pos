import { formatMoney, type CustomerStatement } from "@ai-pos/shared-types";
import { invoiceDueLabel } from "../balanceSettlement";

export function CustomerOpenInvoices({
  statement,
  currency,
}: {
  statement: CustomerStatement;
  currency: string;
}) {
  return (
    <section data-customers="open-invoices">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Open invoices</h3>
      <ul className="mt-1.5 divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {statement.open_invoices.map((invoice) => (
          <li key={invoice.sale_id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
            <span className="min-w-0">
              <span className="block truncate font-mono font-medium text-zinc-800 dark:text-zinc-100">{invoice.invoice}</span>
              <span className={invoice.days_overdue > 0 ? "font-medium text-red-600 dark:text-red-400" : "text-zinc-500"}>
                {invoiceDueLabel(invoice)}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatMoney(invoice.due_balance_cents, currency)}
            </span>
          </li>
        ))}
        {statement.open_invoices.length === 0 ? (
          <li className="px-3 py-2.5 text-xs text-zinc-500">No open invoice.</li>
        ) : null}
      </ul>
    </section>
  );
}
