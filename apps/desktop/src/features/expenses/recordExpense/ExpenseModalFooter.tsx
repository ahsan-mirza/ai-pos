import { Check } from "lucide-react";

export function ExpenseModalFooter({
  busy,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="flex flex-row flex-nowrap items-center justify-end gap-2" data-expense-modal="footer">
      <button
        type="button"
        onClick={onCancel}
        disabled={busy}
        className="box-border inline-flex h-11 items-center justify-center rounded-full border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={onSubmit}
        disabled={busy}
        className="box-border inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-white shadow-sm shadow-primary/30 disabled:opacity-40"
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        {busy ? "Saving…" : "Record Expense"}
      </button>
    </div>
  );
}
