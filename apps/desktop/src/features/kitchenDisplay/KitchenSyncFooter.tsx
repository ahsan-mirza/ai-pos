import { Zap } from "lucide-react";
import type { LiveConnectionState } from "./helpers";

export function KitchenSyncFooter({
  connection,
  lastSyncedAt,
}: {
  connection: LiveConnectionState;
  lastSyncedAt: string | null;
}) {
  const live = connection === "connected";
  const stamp = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString(undefined, {
        weekday: undefined,
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
        live
          ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100"
          : "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-50"
      }`}
      data-kds="sync-footer"
      role="status"
    >
      <Zap className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        {live
          ? "Real-Time Sync Active: Order status updates here are instantly reflected in the POS and other authorized kitchen stations."
          : "Live kitchen synchronization is unavailable. Changes will not show as synchronized to POS until the connection recovers."}{" "}
        <span className="font-medium">Last synced: {stamp}</span>
      </p>
    </div>
  );
}
