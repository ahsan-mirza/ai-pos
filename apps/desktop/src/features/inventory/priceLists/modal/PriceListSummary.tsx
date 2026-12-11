import { PRICE_LIST_SCOPE_LABELS, type PriceListScope } from "@ai-pos/shared-types";
import { CheckCircle2 } from "lucide-react";
import type { ProfilePriceListGuidance } from "./priceListProfile";

export function PriceListSummary({
  guidance,
  name,
  scope,
  targetLabel,
  priority,
  from,
  to,
  active,
  itemCount,
}: {
  guidance: ProfilePriceListGuidance | null;
  name: string;
  scope: PriceListScope;
  targetLabel: string;
  priority: string;
  from: string;
  to: string;
  active: boolean;
  itemCount: number;
}) {
  const validity =
    !from && !to ? "Always" : `${from ? from.slice(0, 10) : "…"} → ${to ? to.slice(0, 10) : "open"}`;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Price list summary</h3>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Business type</dt>
            <dd className="font-medium text-zinc-900 dark:text-zinc-50">{guidance?.label ?? "Unavailable"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Name</dt>
            <dd className="max-w-[9rem] truncate font-medium text-zinc-900 dark:text-zinc-50">{name.trim() || "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Applies to</dt>
            <dd className="text-end font-medium text-zinc-900 dark:text-zinc-50">
              {PRICE_LIST_SCOPE_LABELS[scope]}
              {targetLabel ? ` · ${targetLabel}` : ""}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Priority</dt>
            <dd className="font-medium tabular-nums text-zinc-900 dark:text-zinc-50">{priority || "0"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Validity</dt>
            <dd className="text-end font-medium text-zinc-900 dark:text-zinc-50">{validity}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Items</dt>
            <dd className="font-medium tabular-nums text-zinc-900 dark:text-zinc-50">{itemCount}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Status</dt>
            <dd className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
              {active ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Active
                </>
              ) : (
                "Inactive"
              )}
            </dd>
          </div>
        </dl>
      </section>
      {guidance ? (
        <section className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-100">
          <h3 className="font-semibold">{guidance.shortLabel} features</h3>
          <ul className="mt-2 space-y-1.5">
            {guidance.features.map((feature) => (
              <li key={feature} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
