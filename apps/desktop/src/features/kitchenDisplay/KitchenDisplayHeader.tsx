import { ChefHat, Maximize2, Printer, RefreshCw, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { KitchenConnectionIndicator } from "./KitchenConnectionIndicator";
import type { LiveConnectionState } from "./helpers";

export function KitchenDisplayHeader({
  title = "Kitchen Display (KDS)",
  subtitle = "Manage live kitchen orders with real-time POS synchronization.",
  branchName,
  stationName,
  connection,
  onRefresh,
  refreshing,
  onFullscreen,
  onPrint,
  onSettings,
  canSettings,
}: {
  title?: string;
  subtitle?: string;
  branchName?: string | null;
  stationName?: string | null;
  connection: LiveConnectionState;
  onRefresh?: () => void;
  refreshing?: boolean;
  onFullscreen?: () => void;
  onPrint?: () => void;
  onSettings?: () => void;
  canSettings?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3" data-kds="header">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
            <ChefHat className="h-4 w-4" aria-hidden="true" />
          </span>
          {title}
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
        {(branchName || stationName) && (
          <p className="mt-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {[branchName, stationName].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <KitchenConnectionIndicator state={connection} />
        {onRefresh ? (
          <IconAction label="Refresh kitchen board" onClick={onRefresh} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          </IconAction>
        ) : null}
        {onFullscreen ? (
          <IconAction label="Fullscreen kitchen display" onClick={onFullscreen}>
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </IconAction>
        ) : null}
        {onPrint ? (
          <IconAction label="Print kitchen tickets" onClick={onPrint}>
            <Printer className="h-4 w-4" aria-hidden="true" />
          </IconAction>
        ) : null}
        {canSettings && onSettings ? (
          <IconAction label="Kitchen settings" onClick={onSettings}>
            <Settings className="h-4 w-4" aria-hidden="true" />
          </IconAction>
        ) : null}
      </div>
    </div>
  );
}

function IconAction({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
    >
      {children}
    </button>
  );
}
