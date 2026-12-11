import type { BrandRow as BrandRecord } from "../api";
import { BrandLogo } from "./BrandLogo";

export function BrandRowIdentity({ brand }: { brand: BrandRecord }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <BrandLogo name={brand.name} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{brand.name}</span>
        {brand.code ? (
          <span className="block truncate font-mono text-[length:var(--pos-text-xs)] text-zinc-500">{brand.code}</span>
        ) : null}
      </span>
    </span>
  );
}

export function BrandDescription({ description }: { description: string | null | undefined }) {
  const text = description?.trim();
  if (!text) return <span className="text-zinc-400">—</span>;
  return <span className="line-clamp-2 max-w-[22rem] text-sm text-zinc-600 dark:text-zinc-300">{text}</span>;
}

export function BrandItemCount({ products, models, showModels }: { products: number; models: number; showModels: boolean }) {
  if (showModels) {
    return (
      <span className="tabular-nums text-sm text-zinc-800 dark:text-zinc-100">
        <span className="font-medium">{products}</span>
        <span className="text-zinc-400"> · </span>
        <span className="font-medium">{models}</span>
        <span className="ms-1 text-xs text-zinc-500">models</span>
      </span>
    );
  }
  return <span className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">{products}</span>;
}
