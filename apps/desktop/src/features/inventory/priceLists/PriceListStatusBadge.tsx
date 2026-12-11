import { Calendar, CheckCircle2, MinusCircle, TimerOff } from "lucide-react";
import type { PriceListRow, PriceListStatus } from "../api";
import { normalizeStatus } from "./priceListMetrics";

const STYLE: Record<PriceListStatus, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
  active: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
    Icon: CheckCircle2,
  },
  scheduled: {
    label: "Scheduled",
    className: "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30",
    Icon: Calendar,
  },
  expired: {
    label: "Expired",
    className: "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    Icon: TimerOff,
  },
  off: {
    label: "Inactive",
    className: "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    Icon: MinusCircle,
  },
};

function resolveStatus(row?: PriceListRow, status?: PriceListStatus | string): PriceListStatus {
  if (row) return normalizeStatus(row);
  const raw = String(status ?? "off").toLowerCase();
  if (raw === "active" || raw === "scheduled" || raw === "expired" || raw === "off") return raw;
  return "off";
}

export function PriceListStatusBadge({ row, status }: { row?: PriceListRow; status?: PriceListStatus | string }) {
  const resolved = resolveStatus(row, status);
  const meta = STYLE[resolved];
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ring-1 ${meta.className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
