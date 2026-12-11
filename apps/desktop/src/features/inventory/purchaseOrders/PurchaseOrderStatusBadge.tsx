import { statusLabel } from "./purchaseOrderMetrics";

const STYLES: Record<string, string> = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  ordered: "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200",
  partially_received: "bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-200",
  received: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  cancelled: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
};

export function PurchaseOrderStatusBadge({ status }: { status: string }) {
  const style = STYLES[status] ?? STYLES.draft;
  return (
    <span className={`inline-flex items-center rounded-full px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold ${style}`}>
      {statusLabel(status)}
    </span>
  );
}
