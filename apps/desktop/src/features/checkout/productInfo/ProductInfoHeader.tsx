import { ChefHat, Package, X } from "lucide-react";
import type { ReactNode } from "react";
import { ProductPhoto } from "../ProductPhoto";

export function ProductInfoHeader({
  imageSrc,
  category,
  title,
  subtitle,
  badges,
  menu = false,
  onClose,
}: {
  imageSrc?: string | null;
  category: string;
  title: string;
  subtitle?: string | null;
  badges: ReactNode;
  menu?: boolean;
  onClose: () => void;
}) {
  const CategoryIcon = menu ? ChefHat : Package;
  const categoryLabel = category.trim() || "Uncategorized";

  return (
    <div className="flex items-start gap-3" data-product-info="header">
      <div className="relative h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
        <ProductPhoto src={imageSrc} className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          <CategoryIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{categoryLabel}</span>
        </span>
        <h2
          id="product-details-title"
          title={title}
          className="mt-1.5 line-clamp-2 text-xl font-bold leading-6 tracking-tight text-zinc-950 dark:text-white"
        >
          {title}
        </h2>
        {subtitle ? <p className="mt-0.5 truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p> : null}
        <div className="mt-2">{badges}</div>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="box-border inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
