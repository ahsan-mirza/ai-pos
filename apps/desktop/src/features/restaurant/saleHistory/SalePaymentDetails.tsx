import { formatMoney } from "@ai-pos/shared-types";
import { Banknote, CreditCard, Smartphone } from "lucide-react";
import { methodLabel, type Bill } from "../billHistory";

export function SalePaymentDetails({ bill, compact = false }: { bill: Bill; compact?: boolean }) {
  const money = (cents: number) => formatMoney(cents, bill.currency);
  if (bill.tenders.length === 0) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">No tender was stored on this bill.</p>;
  }

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {!compact ? <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Payment Details</h3> : null}
      <ul className="space-y-2">
        {bill.tenders.map((tender, index) => {
          const Icon =
            tender.method === "card" || tender.method === "bnpl"
              ? CreditCard
              : tender.method === "qr"
                ? Smartphone
                : Banknote;
          return (
            <li
              key={`${tender.method}-${index}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 px-3 py-3 dark:border-zinc-800 dark:bg-zinc-950/40"
            >
              <span className="inline-flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    {methodLabel(tender.method)} Payment
                  </span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">{money(tender.amountCents)}</span>
                </span>
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[0.625rem] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200">
                Paid
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
