import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const TONE: Record<"emerald" | "orange" | "violet" | "red", string> = {
  emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  orange: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  red: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
};

export function PriceChangeMetricCard({
  label,
  value,
  icon: Icon,
  tone = "emerald",
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: keyof typeof TONE;
}) {
  return (
    <div
      data-price-change-metric={label}
      className="flex min-w-0 flex-1 basis-0 items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TONE[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="mt-0.5 truncate text-xl font-semibold tabular-nums text-zinc-950 dark:text-white">{value}</p>
      </div>
    </div>
  );
}

export function PriceChangeMetricGrid({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-nowrap items-stretch gap-2 overflow-x-auto" aria-label="Price change summary">
      {children}
    </div>
  );
}
