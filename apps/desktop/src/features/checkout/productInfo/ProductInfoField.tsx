import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function ProductInfoField({
  icon: Icon,
  label,
  value,
  action,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-900/40">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
        <Icon className="h-[1.125rem] w-[1.125rem]" strokeWidth={2.25} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.6875rem] font-medium leading-4 text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="truncate text-sm font-semibold leading-5 text-zinc-900 dark:text-zinc-100" title={value}>
          {value}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
