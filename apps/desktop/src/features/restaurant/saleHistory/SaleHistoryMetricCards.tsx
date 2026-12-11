import { formatMoney } from "@ai-pos/shared-types";
import { ReceiptText, RotateCcw, Wallet, XCircle } from "lucide-react";
import type { BillKpis } from "../billHistory";
import { SaleMetricCard } from "./SaleMetricCard";

export function SaleHistoryMetricCards({ kpis }: { kpis: BillKpis }) {
  return (
    <section className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Bill totals">
      <SaleMetricCard icon={ReceiptText} tone="text-sky-700 bg-sky-50 dark:bg-sky-500/15 dark:text-sky-200" label="Total Bills" value={String(kpis.count)} />
      <SaleMetricCard
        icon={Wallet}
        tone="text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-200"
        label="Total Sales"
        value={formatMoney(kpis.salesCents, kpis.currency)}
      />
      <SaleMetricCard icon={RotateCcw} tone="text-rose-700 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-200" label="Returns" value={String(kpis.returns)} />
      <SaleMetricCard icon={XCircle} tone="text-zinc-600 bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-300" label="Cancelled" value={String(kpis.cancelled)} />
    </section>
  );
}
