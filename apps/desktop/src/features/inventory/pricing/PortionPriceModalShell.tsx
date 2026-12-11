import type { ReactNode } from "react";

/** Content-sized portion price dialog. One primary scroll area; sticky header/footer. */
export function PortionPriceModalShell({
  labelledBy,
  header,
  footer,
  children,
  onBackdropClose,
}: {
  labelledBy: string;
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
  onBackdropClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A191D]/60 p-0 sm:items-center sm:p-3"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBackdropClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="flex max-h-[100dvh] w-full min-w-0 max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:max-h-[min(92vh,56rem)] sm:rounded-3xl dark:bg-zinc-950"
      >
        <div className="shrink-0 border-b border-zinc-200 px-4 py-4 sm:px-5 dark:border-zinc-800">{header}</div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">{children}</div>
        <div className="shrink-0 border-t border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">{footer}</div>
      </div>
    </div>
  );
}
