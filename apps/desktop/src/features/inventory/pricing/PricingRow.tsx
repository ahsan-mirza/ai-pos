import { Layers, Package } from "lucide-react";
import { ProductPhoto } from "../../checkout/ProductPhoto";
import type { PricingDisplayRow } from "../api";
import { categoryTone, portionCount } from "./pricingMetrics";

export function PricingRowIdentity({ row }: { row: PricingDisplayRow }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <span className="relative flex h-[2.5rem] w-[2.5rem] shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
        <Package className="h-[1rem] w-[1rem]" aria-hidden="true" />
        <ProductPhoto src={row.thumb_url ?? row.image_url} className="absolute inset-0 h-full w-full object-cover" />
      </span>
      <span className="min-w-0 truncate font-medium text-zinc-900 dark:text-zinc-50">{row.name}</span>
    </span>
  );
}

export function PricingCategoryBadge({ category }: { category: string | null | undefined }) {
  const label = category?.trim() || "Uncategorized";
  return (
    <span className={`inline-flex max-w-full truncate rounded-full px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold ${categoryTone(label)}`}>
      {label}
    </span>
  );
}

export function PricingPortionBadge({ row }: { row: PricingDisplayRow }) {
  const count = portionCount(row);
  return (
    <span className="inline-flex h-[1.75rem] min-w-[1.75rem] items-center justify-center gap-1 rounded-full bg-sky-50 px-2 text-[length:var(--pos-text-sm)] font-semibold tabular-nums text-sky-800 dark:bg-sky-500/15 dark:text-sky-200">
      <Layers className="h-[0.875rem] w-[0.875rem]" aria-hidden="true" />
      {count}
    </span>
  );
}

export function PricingStatusBadge({ active }: { active: boolean }) {
  if (active) {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-zinc-100 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      Inactive
    </span>
  );
}
