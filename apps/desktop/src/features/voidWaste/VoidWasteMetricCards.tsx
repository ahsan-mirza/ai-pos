import { formatMoney } from "@ai-pos/shared-types";
import { Ban, Layers, LineChart, Trash2 } from "lucide-react";
import type { VoidWasteKpis } from "./voidWasteMetrics";
import { VoidWasteMetricCard } from "./VoidWasteMetricCard";

export function VoidWasteMetricCards({ kpis }: { kpis: VoidWasteKpis }) {
  const money = (cents: number) => formatMoney(cents, kpis.currency);
  return (
    <section className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Void and waste totals">
      <VoidWasteMetricCard
        icon={Ban}
        tone="text-rose-700 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-200"
        label="Voided Orders"
        value={String(kpis.voidedOrders)}
        detail={money(kpis.voidedValueCents)}
      />
      <VoidWasteMetricCard
        icon={Trash2}
        tone="text-orange-700 bg-orange-50 dark:bg-orange-500/15 dark:text-orange-200"
        label="Wasted Items"
        value={String(kpis.wastedItems)}
        detail={kpis.wastedValueCents == null ? "Value not on ledger" : money(kpis.wastedValueCents)}
      />
      <VoidWasteMetricCard
        icon={Layers}
        tone="text-sky-700 bg-sky-50 dark:bg-sky-500/15 dark:text-sky-200"
        label="Total Loss"
        value={kpis.totalLossCents == null ? "—" : money(kpis.totalLossCents)}
        detail={
          kpis.wastedValueCents == null
            ? "Voided value (selected period)"
            : "Voids + waste (selected period)"
        }
      />
      <VoidWasteMetricCard
        icon={LineChart}
        tone="text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-200"
        label="Void Rate"
        value={kpis.voidRatePct == null ? "—" : `${kpis.voidRatePct}%`}
        detail="Of orders created (selected period)"
      />
    </section>
  );
}
