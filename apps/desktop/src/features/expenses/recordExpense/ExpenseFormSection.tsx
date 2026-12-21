import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Soft orange section band with icon + title wrapping related fields. */
export function ExpenseFormSection({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/40" data-expense-modal="section">
      <div className="flex items-center gap-2 border-b border-primary/10 bg-primary/[0.06] px-3 py-2 dark:bg-primary/10">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-200">{title}</h3>
      </div>
      <div className="space-y-3 p-3 sm:p-3.5">{children}</div>
    </section>
  );
}
