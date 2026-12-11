import { ArrowDownToLine, CalendarDays, ClipboardCheck } from "lucide-react";
import { ExpenseMetricCard } from "./ExpenseMetricCard";
import { formatExpenseRange } from "./expenseMetrics";

export function ExpenseMetricCards({
  spentValue,
  spentCount,
  vatValue,
  pettyValue,
  pettyTitle,
  floatValue,
  from,
  to,
  onTopUp,
  onCount,
  online,
}: {
  spentValue: string;
  spentCount: number;
  vatValue: string;
  pettyValue: string;
  pettyTitle: string;
  floatValue: string;
  from: string;
  to: string;
  onTopUp: () => void;
  onCount: () => void;
  online: boolean;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3" data-expenses="metric-cards">
      <ExpenseMetricCard
        tone="navy"
        label="Spent in the period"
        value={spentValue}
        hint={`${spentCount} expenses, VAT included`}
        footer={
          <p className="inline-flex items-center gap-1.5 text-xs text-white/60">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {formatExpenseRange(from, to)}
          </p>
        }
      />
      <ExpenseMetricCard
        tone="primary"
        label="Recoverable VAT"
        value={vatValue}
        hint="Only VAT on a recorded tax invoice, using this business tax setup."
      />
      <ExpenseMetricCard
        tone="panel"
        label={pettyTitle}
        value={pettyValue}
        hint={`Float: ${floatValue}`}
        actions={
          <div className="flex flex-col gap-1">
            <button
              type="button"
              disabled={!online}
              onClick={onTopUp}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
              Top Up
            </button>
            <button
              type="button"
              disabled={!online}
              onClick={onCount}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Count Float
            </button>
          </div>
        }
      />
    </div>
  );
}
