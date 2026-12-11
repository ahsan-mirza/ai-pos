import { CalendarDays, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateRange } from "./voidWasteMetrics";

export function VoidWasteToolbar({
  from,
  to,
  onRefresh,
  refreshing,
  extra,
}: {
  from: string;
  to: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" data-testid="void-waste-toolbar">
      <span className="inline-flex h-11 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
        <CalendarDays size={15} aria-hidden="true" className="text-zinc-400" />
        {formatDateRange(from, to)}
      </span>
      {onRefresh ? (
        <button
          type="button"
          aria-label="Refresh records"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
          onClick={onRefresh}
        >
          <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
        </button>
      ) : null}
      {extra}
    </div>
  );
}
