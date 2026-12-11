import type { ReactNode } from "react";

/** Sticky footer with Cancel and primary create/save actions. */
export function ProductModalFooter({
  leading,
  onCancel,
  cancelLabel = "Cancel",
  submitLabel,
  submitFormId,
  onSubmit,
  busy = false,
  submitDisabled = false,
}: {
  leading?: ReactNode;
  onCancel: () => void;
  cancelLabel?: string;
  submitLabel: string;
  /** When set, the primary button submits that form via `form` attribute. */
  submitFormId?: string;
  onSubmit?: () => void;
  busy?: boolean;
  submitDisabled?: boolean;
}) {
  return (
    <footer
      data-product-modal="footer"
      className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-zinc-200 bg-white px-4 py-3 sm:px-5 dark:border-zinc-800 dark:bg-zinc-950"
    >
      {leading ? <div className="me-auto flex flex-wrap items-center gap-2">{leading}</div> : null}
      <button
        type="button"
        onClick={onCancel}
        disabled={busy}
        className="box-border inline-flex h-11 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      >
        {cancelLabel}
      </button>
      <button
        type={submitFormId ? "submit" : "button"}
        form={submitFormId}
        onClick={submitFormId ? undefined : onSubmit}
        disabled={busy || submitDisabled}
        className="box-border inline-flex h-11 min-w-[8.5rem] items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-sm shadow-primary/25 disabled:opacity-40"
      >
        {submitLabel}
      </button>
    </footer>
  );
}
