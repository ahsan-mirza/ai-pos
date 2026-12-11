import type { PriceChangeStatus } from "@ai-pos/shared-types";
import { Check, Clock, X } from "lucide-react";

const STYLES: Record<PriceChangeStatus, string> = {
  SCHEDULED: "bg-orange-500/10 text-orange-800 ring-1 ring-orange-500/30 dark:text-orange-300",
  APPLIED: "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  CANCELLED: "bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700",
};

const LABELS: Record<PriceChangeStatus, string> = {
  SCHEDULED: "Scheduled",
  APPLIED: "Completed",
  CANCELLED: "Cancelled",
};

const ICONS: Record<PriceChangeStatus, typeof Check> = {
  SCHEDULED: Clock,
  APPLIED: Check,
  CANCELLED: X,
};

function asStatus(value: string): PriceChangeStatus {
  if (value === "SCHEDULED" || value === "APPLIED" || value === "CANCELLED") return value;
  return "SCHEDULED";
}

export function PriceChangeStatusBadge({ status }: { status: string }) {
  const tone = asStatus(status);
  const Icon = ICONS[tone];
  return (
    <span
      data-price-change-status={tone}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold ${STYLES[tone]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {LABELS[tone]}
    </span>
  );
}
