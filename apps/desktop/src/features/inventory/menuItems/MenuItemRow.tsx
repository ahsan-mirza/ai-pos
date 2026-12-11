import { Package } from "lucide-react";
import { ProductPhoto } from "../../checkout/ProductPhoto";
import type { ProductRow } from "../api";
import { categoryTone } from "./menuItemMetrics";

export function MenuItemRowIdentity({ product }: { product: ProductRow }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <span className="relative flex h-[2.5rem] w-[2.5rem] shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
        <Package className="h-[1rem] w-[1rem]" aria-hidden="true" />
        <ProductPhoto src={product.thumb_url ?? product.image_url} className="absolute inset-0 h-full w-full object-cover" />
      </span>
      <span className="min-w-0 truncate font-medium text-zinc-900 dark:text-zinc-50">{product.name}</span>
    </span>
  );
}

export function MenuItemCategoryBadge({ category }: { category: string | null | undefined }) {
  const label = category?.trim() || "Uncategorized";
  return (
    <span className={`inline-flex max-w-full truncate rounded-full px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold ${categoryTone(label)}`}>
      {label}
    </span>
  );
}

export function MenuItemPortionBadge({ count }: { count: number }) {
  return (
    <span className="inline-flex h-[1.75rem] min-w-[1.75rem] items-center justify-center rounded-full bg-sky-50 px-2 text-[length:var(--pos-text-sm)] font-semibold tabular-nums text-sky-800 dark:bg-sky-500/15 dark:text-sky-200">
      {count}
    </span>
  );
}

export function MenuItemRecipeMark({ hasRecipe }: { hasRecipe: boolean }) {
  if (hasRecipe) {
    return <span className="inline-flex items-center gap-1 text-[length:var(--pos-text-sm)] font-medium text-emerald-700 dark:text-emerald-300">Yes</span>;
  }
  return <span className="inline-flex items-center gap-1 text-[length:var(--pos-text-sm)] font-medium text-zinc-400 dark:text-zinc-500">No</span>;
}
