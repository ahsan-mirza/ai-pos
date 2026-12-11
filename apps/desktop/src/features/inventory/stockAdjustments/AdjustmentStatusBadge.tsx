/**
 * Manual adjustments post immediately through `POST /inventory/adjust`.
 * Draft/pending approval states belong to stock counts, not this ledger path.
 */
export function AdjustmentStatusBadge({ status = "posted" }: { status?: "posted" | "draft" | "pending" | "rejected" }) {
  if (status === "posted") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        Posted
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        Pending
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-red-800 dark:bg-red-500/15 dark:text-red-200">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden="true" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" aria-hidden="true" />
      Draft
    </span>
  );
}
