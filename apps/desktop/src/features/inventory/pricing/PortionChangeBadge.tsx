import { ArrowDown, ArrowUp, Equal, TriangleAlert } from "lucide-react";
import type { PortionChangeKind } from "./portionPriceHelpers";

const styles: Record<PortionChangeKind, string> = {
  increase: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  decrease: "bg-red-50 text-red-800 dark:bg-red-500/15 dark:text-red-200",
  unchanged: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  invalid: "bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-100",
};

const labels: Record<PortionChangeKind, string> = {
  increase: "Increase",
  decrease: "Decrease",
  unchanged: "No change",
  invalid: "Invalid",
};

export function PortionChangeBadge({ kind }: { kind: PortionChangeKind }) {
  const Icon =
    kind === "increase" ? ArrowUp : kind === "decrease" ? ArrowDown : kind === "invalid" ? TriangleAlert : Equal;
  return (
    <span
      className={`inline-flex h-8 min-w-[6.5rem] items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold ${styles[kind]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {labels[kind]}
    </span>
  );
}
