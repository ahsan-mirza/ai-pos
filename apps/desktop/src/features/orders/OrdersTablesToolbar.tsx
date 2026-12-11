import { RefreshCw, Search } from "lucide-react";
import type { ReactNode } from "react";

/** Optional outer toolbar when FloorBoard search is not enough (refresh + secondary filters). */
export function OrdersTablesToolbar({
  query,
  onQueryChange,
  onRefresh,
  refreshing,
  trailing,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" data-testid="orders-tables-toolbar">
      <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
        <span className="sr-only">Search table, order or customer</span>
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Table, order # or customer"
          className="h-11 w-full rounded-2xl border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 dark:border-white/10 dark:bg-zinc-900/60"
        />
      </label>
      {onRefresh ? (
        <button
          type="button"
          aria-label="Refresh floor"
          disabled={refreshing}
          onClick={onRefresh}
          className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-200 bg-white disabled:opacity-40 dark:border-white/10 dark:bg-zinc-900/60"
        >
          <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
        </button>
      ) : null}
      {trailing}
    </div>
  );
}
