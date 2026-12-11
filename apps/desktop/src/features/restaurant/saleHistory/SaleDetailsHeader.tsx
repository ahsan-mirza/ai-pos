import { formatDateTime } from "@ai-pos/ui";
import { UserRound } from "lucide-react";
import type { Bill } from "../billHistory";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import { SaleChannelBadge } from "./SaleChannelBadge";

export function SaleDetailsHeader({ bill, showChannel }: { bill: Bill; showChannel?: boolean }) {
  return (
    <header className="space-y-2.5 border-b border-zinc-200 px-4 pb-3.5 pt-4 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="truncate text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{bill.invoice}</h2>
        <InvoiceStatusBadge badge={bill.badge} />
        {bill.sync === "pending" ? (
          <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            Not synced
          </span>
        ) : null}
      </div>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">{formatDateTime(bill.createdAt)}</p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
        {showChannel ? <SaleChannelBadge channel={bill.channel} /> : null}
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <UserRound size={14} aria-hidden="true" className="shrink-0 text-zinc-400" />
          <span className="truncate">{bill.customer}</span>
        </span>
        <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">
          ·
        </span>
        <span className="text-zinc-500 dark:text-zinc-400">{bill.cashier}</span>
      </div>
    </header>
  );
}
