import { Tags, X } from "lucide-react";
import type { ReactNode } from "react";

export function PriceListHeader({
  title,
  description,
  onClose,
  badge,
}: {
  title: string;
  description: string;
  onClose: () => void;
  badge?: ReactNode;
}) {
  return (
    <div className="shrink-0 space-y-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-zinc-900 dark:text-zinc-50">
            <Tags className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            {title}
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
        </div>
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          aria-label="Close"
          onClick={onClose}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {badge}
    </div>
  );
}
