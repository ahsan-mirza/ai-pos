import { formatWeight, type Availability, type ProductUpsert } from "@ai-pos/shared-types";
import { Boxes } from "lucide-react";
import { stockUnit } from "../catalogCard";
import { productIsTracked } from "./productInfoFields";

function quantityText(product: ProductUpsert, quantity: number): string {
  if (product.sold_by_weight) return formatWeight(quantity);
  const unit = stockUnit(product);
  return unit ? `${quantity} ${unit}` : String(quantity);
}

export function ProductInventorySummary({
  product,
  perVariant = false,
  available,
  here,
  live,
}: {
  product: ProductUpsert;
  perVariant?: boolean;
  available: number;
  here: Availability["branches"][number] | null;
  live: Availability | null;
}) {
  const tracked = productIsTracked(product);

  let body: string;
  if (perVariant) {
    body = "Each size and colour has its own stock, listed below.";
  } else if (!tracked) {
    body = "Stock tracking not applicable.";
  } else {
    const parts = [`Available ${quantityText(product, available)}`];
    if (here) parts.push(`On hand ${quantityText(product, here.quantity_on_hand)}`);
    if (here && here.quantity_reserved > 0) parts.push(`Reserved ${quantityText(product, here.quantity_reserved)}`);
    if (here && (here.min_reorder_level ?? 0) > 0) {
      parts.push(`Reorder ${quantityText(product, here.min_reorder_level ?? 0)}`);
    }
    body = parts.join(" · ");
  }

  return (
    <section
      className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 dark:border-sky-900/60 dark:bg-sky-950/30"
      data-product-info="inventory"
      aria-label="Inventory"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300" aria-hidden="true">
          <Boxes className="h-[1.125rem] w-[1.125rem]" strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Inventory</p>
            <span className="hidden h-4 w-px bg-sky-200 sm:block dark:bg-sky-800" aria-hidden="true" />
            <p className="min-w-0 text-sm text-zinc-600 dark:text-zinc-300">{body}</p>
          </div>
          {tracked && !perVariant && live && live.branches.length > 0 ? (
            <ul className="mt-2 divide-y divide-sky-200/80 text-sm dark:divide-sky-900/50">
              {live.branches.map((branch) => (
                <li key={branch.store_id} className="flex items-baseline justify-between gap-3 py-1">
                  <span className="min-w-0 truncate">
                    {branch.store_name}
                    {branch.is_warehouse ? " · warehouse" : ""}
                  </span>
                  <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">
                    {quantityText(product, branch.quantity_available)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
