import { Clock } from "lucide-react";
import type { TicketAge } from "@ai-pos/shared-types";
import { elapsedClock, relativeAgo } from "./helpers";

export function KitchenPreparationTimer({
  from,
  now,
  age,
  mode = "clock",
  tone = "neutral",
}: {
  from: string;
  now: number;
  age?: TicketAge;
  mode?: "clock" | "ago";
  tone?: "neutral" | "warn" | "ready";
}) {
  const overdue = age === "late" || age === "warn";
  const color =
    tone === "ready"
      ? "text-emerald-700 dark:text-emerald-300"
      : overdue
        ? age === "late"
          ? "text-red-600 dark:text-red-400"
          : "text-amber-700 dark:text-amber-300"
        : "text-zinc-500 dark:text-zinc-400";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${color}`}
      data-kds="timer"
      data-age={age}
      title={relativeAgo(from, now)}
    >
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${
          tone === "ready"
            ? "bg-emerald-100 dark:bg-emerald-500/20"
            : overdue
              ? age === "late"
                ? "bg-red-100 dark:bg-red-500/20"
                : "bg-amber-100 dark:bg-amber-500/20"
              : "bg-zinc-100 dark:bg-zinc-800"
        }`}
      >
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      {mode === "ago" ? relativeAgo(from, now) : elapsedClock(from, now)}
    </span>
  );
}
