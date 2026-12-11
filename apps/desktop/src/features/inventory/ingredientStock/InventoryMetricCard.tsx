import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function InventoryMetricCard({
  label,
  value,
  icon: Icon,
  tone,
  children,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: string;
  children?: ReactNode;
}) {
  return (
    <div
      data-inventory-metric={label}
      className="flex min-w-0 flex-1 basis-0 items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{label}</p>
        {children ?? <p className="mt-1 truncate text-xl font-semibold tabular-nums text-zinc-950 dark:text-white">{value}</p>}
      </div>
    </div>
  );
}
