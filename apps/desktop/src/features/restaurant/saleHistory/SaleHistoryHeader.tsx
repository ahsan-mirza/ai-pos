import { Plus, ReceiptText, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

export function SaleHistoryHeader({
  title = "Sale History",
  subtitle,
  onRefresh,
  onNewSale,
  refreshing,
  actions,
}: {
  title?: string;
  subtitle: string;
  onRefresh: () => void;
  onNewSale: () => void;
  refreshing?: boolean;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
          </span>
          {title}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <button
          type="button"
          aria-label="Refresh"
          title="Refresh"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          onClick={onRefresh}
        >
          <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:brightness-105"
          onClick={onNewSale}
        >
          <Plus size={15} aria-hidden="true" /> New Sale
        </button>
      </div>
    </header>
  );
}
