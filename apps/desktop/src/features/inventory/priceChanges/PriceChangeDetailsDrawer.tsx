import { PRICE_TIER_LABELS, type PriceChange, type PriceTier } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { money } from "../resource";
import { Drawer, QuietButton } from "../ui";
import { PriceChangeStatusBadge } from "./PriceChangeStatusBadge";

function when(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return formatDateTime(value);
  } catch {
    return value;
  }
}

export function PriceChangeDetailsDrawer({
  change,
  onClose,
}: {
  change: PriceChange;
  onClose: () => void;
}) {
  return (
    <Drawer title={change.name} wide onClose={onClose} footer={<QuietButton onClick={onClose}>Close</QuietButton>}>
      <div className="space-y-4" data-price-change-details="true">
        <div className="flex flex-wrap items-center gap-2">
          <PriceChangeStatusBadge status={change.status} />
          <span className="text-sm text-zinc-500">
            {change.status === "APPLIED" && change.applied_at ? `Applied ${when(change.applied_at)}` : `Scheduled ${when(change.run_at)}`}
          </span>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Created by</dt>
            <dd className="font-medium">{change.created_by_name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Products</dt>
            <dd className="font-medium tabular-nums">{change.lines.length}</dd>
          </div>
          {change.note ? (
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Note</dt>
              <dd>{change.note}</dd>
            </div>
          ) : null}
        </dl>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
              <tr>
                <th className="px-3 py-2 font-semibold">Product</th>
                <th className="px-3 py-2 font-semibold">SKU</th>
                <th className="px-3 py-2 font-semibold">Before</th>
                <th className="px-3 py-2 font-semibold">After</th>
              </tr>
            </thead>
            <tbody>
              {change.lines.map((line) => {
                const before =
                  change.status === "APPLIED" ? (line.previous_retail_cents ?? line.current_retail_cents) : line.current_retail_cents;
                const tierKeys = Object.keys({ ...line.current_tier_prices, ...line.tier_prices }) as PriceTier[];
                return (
                  <tr key={`${change.id}-${line.product_id}`} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="px-3 py-2 font-medium">{line.name}</td>
                    <td className="px-3 py-2 font-mono text-xs">{line.sku}</td>
                    <td className="px-3 py-2 tabular-nums">
                      <span className="block">{money(before)}</span>
                      {tierKeys.map((tier) => {
                        const value =
                          change.status === "APPLIED"
                            ? (line.previous_tier_prices?.[tier] ?? line.current_tier_prices[tier])
                            : line.current_tier_prices[tier];
                        if (value == null) return null;
                        return (
                          <span key={tier} className="block text-xs text-zinc-500">
                            {PRICE_TIER_LABELS[tier] ?? tier}: {money(value)}
                          </span>
                        );
                      })}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      <span className="block font-semibold">
                        {line.retail_price_cents == null ? "—" : money(line.retail_price_cents)}
                      </span>
                      {tierKeys.map((tier) => {
                        const value = line.tier_prices[tier];
                        if (value == null) return null;
                        return (
                          <span key={tier} className="block text-xs text-zinc-500">
                            {PRICE_TIER_LABELS[tier] ?? tier}: {money(value)}
                          </span>
                        );
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Drawer>
  );
}
