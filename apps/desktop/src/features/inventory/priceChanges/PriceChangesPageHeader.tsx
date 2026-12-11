import { CalendarClock } from "lucide-react";

export function PriceChangesPageHeader({
  title = "Price changes",
  subtitle = "Plan, apply and track bulk price updates with schedule.",
  branchLabel,
}: {
  title?: string;
  subtitle?: string;
  branchLabel: string;
}) {
  return (
    <header data-price-changes-header="true" className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-zinc-950 dark:text-white">
          <CalendarClock className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          {title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>
      <span className="inline-flex h-11 items-center rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
        {branchLabel}
      </span>
    </header>
  );
}
