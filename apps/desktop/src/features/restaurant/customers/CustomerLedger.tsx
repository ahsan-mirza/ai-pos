import { formatDateTime } from "@ai-pos/ui";
import { formatMoney, type CustomerStatement } from "@ai-pos/shared-types";
import { ledgerDelta, ledgerText } from "../balanceSettlement";

export function CustomerLedger({
  statement,
  currency,
}: {
  statement: CustomerStatement;
  currency: string;
}) {
  return (
    <section data-customers="ledger">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Ledger</h3>
      <ul className="mt-1.5 divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {statement.entries.map((entry) => {
          const delta = ledgerDelta(entry);
          const label = ledgerText(entry) || entry.note || entry.entry_type;
          return (
            <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5 text-xs">
              <span className="text-zinc-500">{formatDateTime(entry.created_at)}</span>
              <span
                className={`text-end font-semibold tabular-nums ${
                  delta.credit ? "text-emerald-700 dark:text-emerald-300" : "text-zinc-900 dark:text-zinc-50"
                }`}
              >
                {delta.credit ? `−${formatMoney(delta.credit, currency)}` : formatMoney(delta.debit ?? 0, currency)}
              </span>
              <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">{label}</span>
              <span className="text-end tabular-nums text-zinc-500">{formatMoney(entry.balance_after_cents, currency)}</span>
            </li>
          );
        })}
        {statement.entries.length === 0 ? <li className="px-3 py-2.5 text-xs text-zinc-500">No ledger entries.</li> : null}
      </ul>
    </section>
  );
}
