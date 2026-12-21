import type { ReactNode } from "react";
import { useEffect } from "react";

export function CustomerModalShell({
  labelledBy,
  describedBy,
  onClose,
  header,
  tabs,
  footer,
  children,
}: {
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  header: ReactNode;
  tabs: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-3 sm:p-4"
      role="presentation"
      data-customer-modal="shell"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className="flex max-h-[min(94vh,56rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-zinc-950"
      >
        <div className="shrink-0 border-b border-zinc-100 px-4 pt-3.5 sm:px-5 dark:border-zinc-800">
          {header}
          <div className="mt-3">{tabs}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">{children}</div>
        <div className="shrink-0 border-t border-zinc-100 px-4 py-3 sm:px-5 dark:border-zinc-800">{footer}</div>
      </div>
    </div>
  );
}
