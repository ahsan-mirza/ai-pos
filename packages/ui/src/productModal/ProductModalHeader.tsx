import { X } from "lucide-react";
import type { ReactNode } from "react";

/** Sticky title row: product title, subtitle, draft/saved chip, close. */
export function ProductModalHeader({
  title,
  subtitle,
  stateLabel = "Draft",
  stateTone = "neutral",
  requiredHint = true,
  onClose,
  trailing,
}: {
  title: string;
  subtitle?: string;
  stateLabel?: string;
  stateTone?: "neutral" | "success" | "warning";
  requiredHint?: boolean;
  onClose: () => void;
  trailing?: ReactNode;
}) {
  const chip =
    stateTone === "success"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : stateTone === "warning"
        ? "bg-amber-500/10 text-amber-800 dark:text-amber-300"
        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";

  return (
    <header
      data-product-modal="header"
      className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:px-5 dark:border-zinc-800"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-white sm:text-xl">{title}</h2>
          <span className={`inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold ${chip}`}>{stateLabel}</span>
          {requiredHint ? <span className="text-xs text-zinc-500">* Required</span> : null}
        </div>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="box-border inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
