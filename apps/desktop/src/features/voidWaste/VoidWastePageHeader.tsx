import { Download, Plus, Trash2 } from "lucide-react";

export function VoidWastePageHeader({
  title = "Void & Waste",
  subtitle = "Track voided orders and wasted items with reasons, quantities and value. All actions are recorded for audit and reporting.",
  canExport,
  canRecordWaste,
  onExport,
  onRecordWaste,
}: {
  title?: string;
  subtitle?: string;
  canExport?: boolean;
  canRecordWaste?: boolean;
  onExport?: () => void;
  onRecordWaste?: () => void;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </span>
          {title}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canExport && onExport ? (
          <button
            type="button"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            onClick={onExport}
          >
            <Download size={15} aria-hidden="true" /> Export
          </button>
        ) : null}
        {canRecordWaste && onRecordWaste ? (
          <button
            type="button"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:brightness-105"
            onClick={onRecordWaste}
          >
            <Plus size={15} aria-hidden="true" /> Record Waste
          </button>
        ) : null}
      </div>
    </header>
  );
}
