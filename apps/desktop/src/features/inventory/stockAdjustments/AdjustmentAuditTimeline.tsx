import { formatDateTime } from "@ai-pos/ui";
import type { MovementRow } from "../api";
import { quantityLabel, reasonLabel } from "./adjustmentMetrics";

/** Manual adjusts have one ledger event — the posted movement itself (no separate approval trail). */
export function AdjustmentAuditTimeline({ row }: { row: MovementRow }) {
  return (
    <ol className="space-y-3 border-s border-zinc-200 ps-4 dark:border-zinc-700">
      <li className="relative">
        <span className="absolute -start-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Posted to ledger</p>
        <p className="text-xs text-zinc-500">{formatDateTime(row.created_at)}</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
          {row.user_name ?? "System"} · {quantityLabel(row.quantity)} · {reasonLabel(row.reason_code)}
        </p>
        {row.note ? <p className="mt-1 text-sm text-zinc-500">{row.note}</p> : null}
      </li>
    </ol>
  );
}
