import { Plus, Trash2 } from "lucide-react";

export function VoidWasteEmptyState({
  title = "No records in this view",
  description = "Voided orders and posted waste for this branch appear here.",
  onRecordWaste,
}: {
  title?: string;
  description?: string;
  onRecordWaste?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
        <Trash2 size={22} aria-hidden="true" />
      </span>
      <div>
        <p className="font-semibold text-zinc-900 dark:text-zinc-50">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      </div>
      {onRecordWaste ? (
        <button
          type="button"
          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-white"
          onClick={onRecordWaste}
        >
          <Plus size={15} aria-hidden="true" /> Record Waste
        </button>
      ) : null}
    </div>
  );
}
