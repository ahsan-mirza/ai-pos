import { Plus } from "lucide-react";

export function ModalActionBar({
  cancelLabel = "Cancel",
  confirmLabel,
  confirmDisabled,
  onCancel,
  confirmType = "submit",
  onConfirm,
}: {
  cancelLabel?: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  onCancel: () => void;
  confirmType?: "submit" | "button";
  onConfirm?: () => void;
}) {
  return (
    <div className="flex shrink-0 flex-col-reverse gap-[var(--pos-space-3)] sm:flex-row">
      <button
        type="button"
        onClick={onCancel}
        className="control-focus inline-flex min-h-[3.5rem] flex-1 items-center justify-center rounded-[var(--pos-radius-xl)] border border-zinc-200 bg-white px-[var(--pos-space-5)] text-[length:var(--pos-text-md)] font-semibold text-charcoal transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
      >
        {cancelLabel}
      </button>
      <button
        type={confirmType}
        disabled={confirmDisabled}
        onClick={onConfirm}
        className="control-focus inline-flex min-h-[3.5rem] flex-1 items-center justify-center gap-[0.625rem] rounded-[var(--pos-radius-xl)] bg-primary px-[var(--pos-space-5)] text-[length:var(--pos-text-md)] font-semibold text-white shadow-sm transition-colors hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-primary"
      >
        <span className="flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full bg-white/20" aria-hidden="true">
          <Plus className="h-[0.875rem] w-[0.875rem]" strokeWidth={3} />
        </span>
        {confirmLabel}
      </button>
    </div>
  );
}
