import { stockStatusLabel, type StockStatus } from "@ai-pos/shared-types";
import { AlertTriangle, Check, PackageX, TrendingUp } from "lucide-react";

const STYLES: Record<StockStatus, string> = {
  ok: "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  low: "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-300",
  out: "bg-red-500/10 text-red-700 ring-1 ring-red-500/30 dark:text-red-300",
  over: "bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700",
  unavailable: "bg-red-500/10 text-red-700 ring-1 ring-red-500/30 dark:text-red-300",
};

const ICONS: Record<StockStatus, typeof Check> = {
  ok: Check,
  low: AlertTriangle,
  out: PackageX,
  over: TrendingUp,
  unavailable: PackageX,
};

function asStatus(value: string): StockStatus {
  if (value === "ok" || value === "low" || value === "out" || value === "over" || value === "unavailable") return value;
  return "ok";
}

/** In-stock / low / out badge for ingredient and stock rows. */
export function StockStatusBadge({ status }: { status: string }) {
  const tone = asStatus(status);
  const Icon = ICONS[tone];
  return (
    <span
      data-stock-status={tone}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold ${STYLES[tone]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {stockStatusLabel(tone)}
    </span>
  );
}
