export function SupplierModalFooter({
  mode,
  busy,
  addAnother,
  onAddAnother,
  onCancel,
  onSubmit,
}: {
  mode: "create" | "edit";
  busy: boolean;
  addAnother: boolean;
  onAddAnother: (next: boolean) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" data-supplier-modal="footer">
      {mode === "create" ? (
        <label className="inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-zinc-300 text-primary focus-visible:ring-primary/50"
            checked={addAnother}
            onChange={(event) => onAddAnother(event.target.checked)}
          />
          Add another supplier
        </label>
      ) : (
        <span />
      )}
      <div className="flex flex-row flex-nowrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="box-border inline-flex h-11 items-center rounded-full border border-zinc-200 bg-white px-4 text-sm font-semibold disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onSubmit}
          className="box-border inline-flex h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white shadow-sm shadow-primary/30 disabled:opacity-40"
        >
          {busy ? "Saving…" : mode === "edit" ? "Save Supplier" : "Add Supplier"}
        </button>
      </div>
    </div>
  );
}
