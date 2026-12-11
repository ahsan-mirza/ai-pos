import type { ExpensePaidFrom } from "@ai-pos/shared-types";
import { paidFromLabels } from "./expenseMetrics";

export function ExpensePaymentSourceBadge({ paidFrom }: { paidFrom: ExpensePaidFrom }) {
  const tone =
    paidFrom === "PETTY_CASH"
      ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
      : paidFrom === "CARD"
        ? "bg-sky-500/10 text-sky-700 dark:text-sky-300"
        : "bg-zinc-500/10 text-zinc-700 dark:text-zinc-300";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {paidFromLabels[paidFrom]}
    </span>
  );
}
