import type { LucideIcon } from "lucide-react";

export function SaleMetricCard({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
}) {
  return (
    <article className="flex min-h-[4.75rem] min-w-0 items-center gap-3 rounded-2xl border border-zinc-200/90 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-zinc-900">
      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[0.6875rem] font-medium uppercase tracking-[0.04em] text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        <span className="mt-0.5 block truncate text-xl font-semibold tabular-nums leading-tight text-zinc-900 dark:text-zinc-50">
          {value}
        </span>
      </span>
    </article>
  );
}
