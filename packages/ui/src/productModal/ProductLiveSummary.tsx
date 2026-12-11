import { Check, ImageIcon, Package } from "lucide-react";
import type { ProductLiveSummaryModel } from "./types";

/** Compact live preview of the in-progress product; does not persist. */
export function ProductLiveSummary({
  model,
  collapsible = false,
  open = true,
  onToggle,
}: {
  model: ProductLiveSummaryModel;
  collapsible?: boolean;
  open?: boolean;
  onToggle?: () => void;
}) {
  const body = (
    <div className="space-y-3" data-product-modal="live-summary">
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/60">
        {model.imageUrl ? (
          <img src={model.imageUrl} alt={model.imageAlt ?? ""} className="aspect-[4/3] w-full object-cover" />
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center text-zinc-300 dark:text-zinc-600">
            <ImageIcon className="h-10 w-10" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-base font-semibold text-zinc-950 dark:text-white">{model.title || "Untitled product"}</p>
        {model.category ? (
          <span className="mt-1 inline-flex max-w-full truncate rounded-full bg-primary/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-primary">
            {model.category}
          </span>
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        {model.priceLabel ? (
          <div className="rounded-xl bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/80">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500">Price</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{model.priceLabel}</dd>
          </div>
        ) : null}
        {model.portionCount != null ? (
          <div className="rounded-xl bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/80">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500">Portions</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{model.portionCount}</dd>
          </div>
        ) : null}
        {model.recipeLabel ? (
          <div className="rounded-xl bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/80">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500">Recipe</dt>
            <dd className="mt-0.5 flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-50">
              {model.recipeLabel === "Yes" ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : null}
              {model.recipeLabel}
            </dd>
          </div>
        ) : null}
        {model.modifiersLabel ? (
          <div className="rounded-xl bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/80">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500">Modifiers</dt>
            <dd className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-50">{model.modifiersLabel}</dd>
          </div>
        ) : null}
        {model.statusLabel ? (
          <div className="rounded-xl bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/80">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500">Status</dt>
            <dd
              className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                model.statusTone === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : model.statusTone === "warning"
                    ? "bg-amber-500/10 text-amber-800"
                    : "bg-zinc-200/80 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200"
              }`}
            >
              {model.statusLabel}
            </dd>
          </div>
        ) : null}
      </dl>
      {model.branchLabel ? (
        <p className="flex items-center gap-1.5 text-xs text-zinc-500">
          <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {model.branchLabel}
        </p>
      ) : null}
    </div>
  );

  if (!collapsible) {
    return (
      <aside className="hidden w-64 shrink-0 overflow-y-auto border-s border-zinc-200 p-4 xl:block dark:border-zinc-800">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">Live summary</p>
        {body}
      </aside>
    );
  }

  return (
    <div className="border-b border-zinc-200 xl:hidden dark:border-zinc-800">
      <button
        type="button"
        onClick={onToggle}
        className="flex min-h-11 w-full items-center justify-between px-4 text-sm font-semibold text-zinc-700 dark:text-zinc-200"
        aria-expanded={open}
      >
        Live summary
        <span className="text-xs font-medium text-zinc-500">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? <div className="px-4 pb-4">{body}</div> : null}
    </div>
  );
}
