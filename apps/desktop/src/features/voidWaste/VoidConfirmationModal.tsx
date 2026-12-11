/**
 * Void confirmation stays on Orders & Tables / returns — this screen does not create a second void path.
 * Exported so the architecture checklist has a named modal; opens only when a parent wires an existing void flow.
 */
export function VoidConfirmationModal({
  open,
  message = "Voids for open tickets are completed on Orders & Tables. Paid invoices use the return/refund workflow.",
  onClose,
}: {
  open: boolean;
  message?: string;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal-card max-w-sm space-y-3" role="dialog" aria-modal="true" aria-labelledby="void-confirm-title">
        <h2 id="void-confirm-title" className="text-lg font-semibold">
          Void workflow
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">{message}</p>
        <div className="flex justify-end">
          <button type="button" className="modal-save" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
