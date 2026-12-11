import type { CategoryRow as CategoryRecord } from "../api";
import { CategoryImage } from "./CategoryImage";

export function CategoryRowIdentity({ category }: { category: CategoryRecord }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <CategoryImage imageKey={category.image_key} name={category.name} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{category.name}</span>
        {category.code ? (
          <span className="block truncate font-mono text-[length:var(--pos-text-xs)] text-zinc-500">{category.code}</span>
        ) : null}
      </span>
    </span>
  );
}

export function CategoryDescription({ description }: { description: string | null | undefined }) {
  const text = description?.trim();
  if (!text) return <span className="text-zinc-400">—</span>;
  return <span className="line-clamp-2 max-w-[22rem] text-sm text-zinc-600 dark:text-zinc-300">{text}</span>;
}

export function CategoryItemCount({ count }: { count: number }) {
  return <span className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">{count}</span>;
}
