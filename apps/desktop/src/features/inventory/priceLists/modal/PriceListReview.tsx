import { PRICE_LIST_SCOPE_LABELS, type PriceListScope } from "@ai-pos/shared-types";
import type { DraftListItem } from "../PriceListItemEditor";
import type { ProfilePriceListGuidance } from "./priceListProfile";

export function PriceListReview({
  guidance,
  name,
  scope,
  targetLabel,
  priority,
  from,
  to,
  active,
  items,
}: {
  guidance: ProfilePriceListGuidance | null;
  name: string;
  scope: PriceListScope;
  targetLabel: string;
  priority: string;
  from: string;
  to: string;
  active: boolean;
  items: readonly DraftListItem[];
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Review & Save</h3>
        <p className="text-sm text-zinc-500">Confirm the list configuration. Saving uses the canonical price-list API.</p>
      </div>
      <dl className="grid gap-3 rounded-2xl border border-zinc-200 p-4 text-sm dark:border-zinc-800 sm:grid-cols-2">
        <div>
          <dt className="text-zinc-500">Name</dt>
          <dd className="font-semibold">{name}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Business type</dt>
          <dd className="font-semibold">{guidance?.label ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Applies to</dt>
          <dd className="font-semibold">
            {PRICE_LIST_SCOPE_LABELS[scope]}
            {targetLabel ? ` · ${targetLabel}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-zinc-500">Priority</dt>
          <dd className="font-semibold tabular-nums">{priority || "0"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Valid from</dt>
          <dd className="font-semibold">{from || "Always"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Valid until</dt>
          <dd className="font-semibold">{to || "Open"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Status</dt>
          <dd className="font-semibold">{active ? "Active" : "Inactive"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Items</dt>
          <dd className="font-semibold tabular-nums">{items.length}</dd>
        </div>
      </dl>
      {items.length > 0 ? (
        <ul className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
          {items.slice(0, 40).map((item) => (
            <li key={item.product_id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate font-medium">{item.name}</span>
              <span className="shrink-0 tabular-nums text-zinc-500">
                {item.mode === "price" ? item.value : `${item.value}% off`}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-500">No products assigned yet. You can add them after save from the list editor.</p>
      )}
    </div>
  );
}
