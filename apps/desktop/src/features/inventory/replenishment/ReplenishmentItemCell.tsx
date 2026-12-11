import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { Package } from "lucide-react";

export function ReplenishmentItemCell({ row }: { row: ReplenishmentSuggestion }) {
  return (
    <div className="flex min-w-0 items-center gap-3" data-replenishment="item-cell">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
        <Package className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{row.product_name}</p>
        <p className="truncate font-mono text-xs text-zinc-500">{row.sku}</p>
      </div>
    </div>
  );
}
