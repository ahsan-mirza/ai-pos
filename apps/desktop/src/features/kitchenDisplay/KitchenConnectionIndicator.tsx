import { Signal, SignalHigh, SignalLow, WifiOff } from "lucide-react";
import type { LiveConnectionState } from "./helpers";

const LABEL: Record<LiveConnectionState, string> = {
  connected: "Live Sync (POS Connected)",
  reconnecting: "Reconnecting…",
  offline: "Live Sync Offline",
  sync_error: "Sync Error",
};

const STYLE: Record<LiveConnectionState, string> = {
  connected: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200",
  reconnecting: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-100",
  offline: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  sync_error: "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200",
};

export function KitchenConnectionIndicator({
  state,
  className = "",
}: {
  state: LiveConnectionState;
  className?: string;
}) {
  const Icon = state === "connected" ? SignalHigh : state === "reconnecting" ? SignalLow : state === "offline" ? WifiOff : Signal;
  return (
    <span
      className={`inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold ${STYLE[state]} ${className}`}
      data-kds="connection"
      data-state={state}
      role="status"
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {LABEL[state]}
    </span>
  );
}
