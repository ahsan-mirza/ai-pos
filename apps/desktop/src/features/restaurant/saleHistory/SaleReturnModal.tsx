import { createPortal } from "react-dom";
import type { CashierSession } from "../../auth/session";
import { ReturnsPage } from "../../returns/ReturnsPage";

/** Full-screen return workspace — reuses the existing ReturnsPage workflow. */
export function SaleReturnModal({
  session,
  invoice,
  onClose,
}: {
  session: CashierSession;
  invoice: string;
  onClose: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[90] flex h-dvh w-dvw flex-col overflow-hidden bg-slate-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="min-w-0 truncate text-sm font-medium">Return {invoice}</p>
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-full border border-line px-3 text-sm font-semibold dark:border-zinc-700"
          onClick={onClose}
        >
          Back to bills
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <ReturnsPage session={session} openingInvoice={invoice} />
      </div>
    </div>,
    document.body,
  );
}

export function SaleCancelDialog({
  invoice,
  reason,
  onReason,
  onClose,
  onConfirm,
}: {
  invoice: string;
  reason: string;
  onReason: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" aria-label="Dismiss cancellation" className="absolute inset-0 bg-charcoal/40" onClick={onClose} />
      <form
        className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl dark:bg-zinc-900"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        <h2 className="text-lg font-semibold">Cancel {invoice}</h2>
        <p className="mt-1 text-sm text-charcoal/70 dark:text-zinc-400">
          A completed bill is reversed as a return. The saved prices stay as they were billed. A reason is required.
        </p>
        <label className="mt-3 block text-sm font-medium">
          Reason
          <textarea
            required
            value={reason}
            onChange={(event) => onReason(event.target.value)}
            className="mt-1 min-h-24 w-full rounded-xl border border-line px-3 py-2 text-sm font-normal dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="box-border inline-flex h-11 items-center rounded-full border border-line px-4 text-sm font-semibold dark:border-zinc-700"
            onClick={onClose}
          >
            Close
          </button>
          <button
            type="submit"
            className="box-border inline-flex h-11 items-center rounded-full bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-40"
            disabled={reason.trim().length === 0}
          >
            Continue to return
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
