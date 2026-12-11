import { badgeLabel, type BillBadge } from "../billHistory";

const STYLES: Record<BillBadge, string> = {
  paid: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100",
  partial: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100",
  unpaid: "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-100",
  returned: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-100",
  cancelled: "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-200",
};

export function InvoiceStatusBadge({ badge }: { badge: BillBadge }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[badge]}`}>
      {badgeLabel(badge)}
    </span>
  );
}
