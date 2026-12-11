import { formatMoney } from "@ai-pos/shared-types";
import type { Bill } from "../billHistory";
import { SalePaymentDetails } from "./SalePaymentDetails";
import { SaleTotalsPanel } from "./SaleTotalsPanel";

export function SaleItemsTable({ bill, showSummary = true }: { bill: Bill; showSummary?: boolean }) {
  const money = (cents: number) => formatMoney(cents, bill.currency);
  return (
    <div className="min-w-0 space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[18rem] text-left">
          <thead>
            <tr className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
              <th className="py-2 pe-2 font-semibold">Item</th>
              <th className="py-2 pe-2 font-semibold">Qty</th>
              <th className="py-2 pe-2 text-end font-semibold">Unit Price</th>
              <th className="py-2 text-end font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {bill.lines.map((line, index) => (
              <tr key={`${line.name}-${index}`} className="border-t border-zinc-100 dark:border-zinc-800">
                <td className="py-3 pe-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-xs font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-200"
                      aria-hidden="true"
                    >
                      {line.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{line.name}</span>
                      {line.detail ? <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{line.detail}</span> : null}
                    </span>
                  </div>
                </td>
                <td className="py-3 pe-2 tabular-nums text-zinc-700 dark:text-zinc-300">{line.quantity}</td>
                <td className="py-3 pe-2 text-end tabular-nums text-zinc-700 dark:text-zinc-300">{money(line.unitCents)}</td>
                <td className="py-3 text-end font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{money(line.lineCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showSummary ? (
        <>
          <SaleTotalsPanel bill={bill} />
          <SalePaymentDetails bill={bill} />
        </>
      ) : null}
    </div>
  );
}
