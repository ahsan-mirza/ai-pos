import type { TableStatus } from "@ai-pos/shared-types";

const STYLES: Record<string, string> = {
  free: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  seated: "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200",
  ordered: "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200",
  bill: "bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-100",
};

const LABELS: Record<string, string> = {
  free: "Available",
  seated: "Occupied",
  ordered: "Occupied",
  bill: "Bill requested",
};

export function TableStatusBadge({ status }: { status: TableStatus | string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STYLES[status] ?? STYLES.free}`}>
      {LABELS[status] ?? status}
    </span>
  );
}
