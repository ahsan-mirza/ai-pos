import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const TONE: Record<"emerald" | "orange" | "violet" | "sky", string> = {
  emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  orange: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  sky: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
};

export function MenuItemMetricCard({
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
    <div className="flex min-w-0 flex-1 basis-0 items-center gap-[var(--pos-space-3)] rounded-2xl border border-zinc-200 bg-white px-[var(--pos-space-4)] py-[var(--pos-space-3)] dark:border-zinc-800 dark:bg-zinc-900">
      <span className={`flex h-[2.75rem] w-[2.75rem] shrink-0 items-center justify-center rounded-xl ${TONE[tone]}`}>
        <Icon className="h-[1.25rem] w-[1.25rem]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[length:var(--pos-text-sm)] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="truncate text-[length:var(--pos-text-xl)] font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{value}</p>
      </div>
    </div>
  );
}

export function MenuItemMetricGrid({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-nowrap items-stretch gap-[var(--pos-space-3)] overflow-x-auto">
      {children}
    </div>
  );
}
