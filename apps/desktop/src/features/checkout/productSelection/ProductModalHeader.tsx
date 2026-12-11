import { UtensilsCrossed, X } from "lucide-react";
import type { ReactNode } from "react";
import { ProductPhoto } from "../ProductPhoto";

export function ProductModalHeader({
  titleId,
  name,
  category,
  imageSrc,
  description,
  onClose,
  fallbackIcon,
}: {
  titleId: string;
  name: string;
  category?: string | null;
  imageSrc?: string | null;
  description: string;
  onClose: () => void;
  fallbackIcon?: ReactNode;
}) {
  const categoryLabel = category?.trim() || null;

  return (
    <div className="flex items-start gap-[var(--pos-space-3)]">
      <span className="relative flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-[var(--pos-radius-xl)] bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
        {fallbackIcon ?? <UtensilsCrossed className="h-[1.75rem] w-[1.75rem]" aria-hidden="true" />}
        <ProductPhoto src={imageSrc} className="absolute inset-0 h-full w-full object-cover" />
      </span>
      <div className="min-w-0 flex-1 pt-[0.125rem]">
        <h2 id={titleId} className="truncate text-[length:var(--pos-text-xl)] font-semibold leading-snug text-charcoal dark:text-zinc-100">
          {name}
        </h2>
        {categoryLabel ? (
          <p className="mt-[0.375rem] flex min-w-0 items-center gap-[0.375rem] text-[length:var(--pos-text-base)] text-zinc-500 dark:text-zinc-400">
            <UtensilsCrossed className="h-[0.875rem] w-[0.875rem] shrink-0" aria-hidden="true" />
            <span className="truncate">{categoryLabel}</span>
          </p>
        ) : null}
        <p className="mt-[0.375rem] text-[length:var(--pos-text-base)] text-zinc-500 dark:text-zinc-400">{description}</p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="control-focus flex h-[3rem] w-[3rem] shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-charcoal dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-white"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
