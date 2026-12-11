import { Plus, ReceiptText } from "lucide-react";

export function SaleEmptyState({
  title = "No bills in this view",
  description = "Bills saved on this register show up here, including while this till is online.",
  onNewSale,
  cloudAction,
}: {
  title?: string;
  description?: string;
  onNewSale?: () => void;
  cloudAction?: { label: string; busy?: boolean; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
        <ReceiptText size={22} aria-hidden="true" />
      </span>
      <div>
        <p className="font-semibold text-zinc-900 dark:text-zinc-50">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {cloudAction ? (
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-full border border-zinc-200 bg-white px-3 text-sm font-semibold disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
            disabled={cloudAction.busy}
            onClick={cloudAction.onClick}
          >
            {cloudAction.busy ? "Searching…" : cloudAction.label}
          </button>
        ) : null}
        {onNewSale ? (
          <button type="button" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-white" onClick={onNewSale}>
            <Plus size={15} aria-hidden="true" /> New Sale
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function SaleNoSelectionState() {
  return (
    <aside className="flex min-h-[12rem] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
        <ReceiptText size={18} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Select a bill</p>
      <p className="max-w-[14rem] text-sm text-zinc-500 dark:text-zinc-400">
        Saved lines, tax, payments, and balance appear here.
      </p>
    </aside>
  );
}
