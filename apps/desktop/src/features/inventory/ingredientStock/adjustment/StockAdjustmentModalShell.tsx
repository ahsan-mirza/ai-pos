import type { ReactNode } from "react";
import { StockAdjustmentHeader } from "./StockAdjustmentHeader";

export function StockAdjustmentModalShell({
  title,
  description,
  onClose,
  footer,
  children,
}: {
  title?: string;
  description?: string;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      role="presentation"
      data-stock-adjustment="modal"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title ?? "Adjust Stock"}
        className="relative z-10 flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-zinc-950"
      >
        <StockAdjustmentHeader title={title} description={description} onClose={onClose} />
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <div className="shrink-0 border-t border-zinc-200 p-4 dark:border-zinc-800">{footer}</div>
      </div>
    </div>
  );
}
