import { CalendarDays, Download } from "lucide-react";
import type { ReactNode } from "react";

function formatRange(from: string, to: string): string {
  const fmt = (iso: string) => {
    if (!iso) return "";
    const date = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  };
  if (from && to) return `${fmt(from)} - ${fmt(to)}`;
  if (from) return `From ${fmt(from)}`;
  if (to) return `Until ${fmt(to)}`;
  return "All dates";
}

/** Date-range chip + optional export — sits beside DataTable search/Filters (design toolbar). */
export function SaleHistoryToolbar({
  from,
  to,
  onExport,
  canExport,
  extra,
}: {
  from?: string;
  to?: string;
  onExport?: () => void;
  canExport?: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" data-testid="sale-history-toolbar">
      <span className="inline-flex h-11 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
        <CalendarDays size={15} aria-hidden="true" className="text-zinc-400" />
        {formatRange(from ?? "", to ?? "")}
      </span>
      {canExport && onExport ? (
        <button
          type="button"
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          onClick={onExport}
        >
          <Download size={15} aria-hidden="true" /> Export
        </button>
      ) : null}
      {extra}
    </div>
  );
}
