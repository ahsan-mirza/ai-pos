import { Filter, Search } from "lucide-react";
import type { ReactNode } from "react";

export function KitchenDisplayToolbar({
  search,
  onSearchChange,
  onFilters,
  filtersOpen,
  stationSlot,
  trailing,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  onFilters?: () => void;
  filtersOpen?: boolean;
  stationSlot?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" data-kds="toolbar">
      {stationSlot}
      <label className="relative min-w-[14rem] flex-1">
        <span className="sr-only">Search orders</span>
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search order, table or item..."
          className="h-11 w-full rounded-xl border border-zinc-200 bg-white pe-3 ps-10 text-sm text-zinc-900 outline-none ring-orange-500/30 placeholder:text-zinc-400 focus:ring-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </label>
      {onFilters ? (
        <button
          type="button"
          aria-pressed={filtersOpen}
          onClick={onFilters}
          className={`inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${
            filtersOpen
              ? "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-100"
              : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          }`}
        >
          <Filter className="h-4 w-4" aria-hidden="true" />
          Filters
        </button>
      ) : null}
      {trailing}
    </div>
  );
}
