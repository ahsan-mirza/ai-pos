import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { suggestionStatusLabel, suggestionStatusTone } from "./replenishmentMetrics";

const TONE: Record<ReturnType<typeof suggestionStatusTone>, string> = {
  blue: "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200",
  amber: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200",
  green: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  zinc: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
};

export function ReplenishmentStatusBadge({ row }: { row: ReplenishmentSuggestion }) {
  const tone = suggestionStatusTone(row);
  return (
    <span
      className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-xs font-semibold ${TONE[tone]}`}
      data-replenishment="status"
    >
      {suggestionStatusLabel(row)}
    </span>
  );
}
