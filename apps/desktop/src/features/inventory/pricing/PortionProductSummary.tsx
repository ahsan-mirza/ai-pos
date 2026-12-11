import { Info, Package, UtensilsCrossed } from "lucide-react";
import { ProductPhoto } from "../../checkout/ProductPhoto";
import type { PricingDisplayRow } from "../api";

export function PortionProductSummary({ row }: { row: PricingDisplayRow }) {
  const category = row.category?.trim() || "Uncategorized";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-orange-100 bg-[#FFF4EC] px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-orange-500/20 dark:bg-orange-500/10">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white text-zinc-400 shadow-sm dark:bg-zinc-900">
          <Package className="h-5 w-5" aria-hidden="true" />
          <ProductPhoto src={row.thumb_url ?? row.image_url} className="absolute inset-0 h-full w-full object-cover" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-50">{row.name}</p>
          <span className="mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-orange-800 dark:bg-zinc-950/40 dark:text-orange-200">
            <UtensilsCrossed className="h-3 w-3 shrink-0" aria-hidden="true" />
            {category}
          </span>
        </div>
      </div>
      <p className="inline-flex max-w-xl items-start gap-2 text-sm text-zinc-600 dark:text-zinc-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>Portions are prices of this same menu item, not separate products.</span>
      </p>
    </div>
  );
}
