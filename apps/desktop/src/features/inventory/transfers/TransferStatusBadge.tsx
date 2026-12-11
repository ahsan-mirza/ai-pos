import type { TransferStatus } from "@ai-pos/shared-types";
import { transferStatusLabel, transferStatusTone } from "./transferMetrics";

const TONE: Record<ReturnType<typeof transferStatusTone>, string> = {
  amber: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200",
  blue: "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200",
  green: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  zinc: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
};

const DOT: Record<ReturnType<typeof transferStatusTone>, string> = {
  amber: "bg-amber-500",
  blue: "bg-sky-500",
  green: "bg-emerald-500",
  zinc: "bg-zinc-400",
};

export function TransferStatusBadge({ status }: { status: TransferStatus | string }) {
  const tone = transferStatusTone(status as TransferStatus);
  return (
    <span
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ${TONE[tone]}`}
      data-transfers="status"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} aria-hidden="true" />
      {transferStatusLabel(status)}
    </span>
  );
}
