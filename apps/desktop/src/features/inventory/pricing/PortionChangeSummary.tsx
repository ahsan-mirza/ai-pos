import { ArrowDown, ArrowUp, Equal, Layers } from "lucide-react";
import type { ReactNode } from "react";
import type { PortionChangeStats } from "./portionPriceHelpers";

function SummaryStat({
  label,
  value,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: number;
  icon: ReactNode;
  tone?: "neutral" | "up" | "down" | "flat";
}) {
  const color =
    tone === "up"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "down"
        ? "text-red-700 dark:text-red-300"
        : tone === "flat"
          ? "text-zinc-500"
          : "text-zinc-900 dark:text-zinc-50";
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3 py-2.5 dark:bg-zinc-900/80">
      <span className="inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
        <span className={color}>{icon}</span>
        {label}
      </span>
      <span className={`text-base font-semibold tabular-nums ${color}`}>{value}</span>
    </div>
  );
}

export function PortionChangeSummary({ stats }: { stats: PortionChangeStats }) {
  return (
    <aside className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Layers className="h-4 w-4" aria-hidden="true" />
        </span>
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">Change summary</h3>
      </div>
      <div className="space-y-2">
        <SummaryStat label="Portions to update" value={stats.affected} icon={<Layers className="h-4 w-4" aria-hidden="true" />} />
        <SummaryStat
          label="Price increase"
          value={stats.increases}
          tone="up"
          icon={<ArrowUp className="h-4 w-4" aria-hidden="true" />}
        />
        <SummaryStat
          label="Price decrease"
          value={stats.decreases}
          tone="down"
          icon={<ArrowDown className="h-4 w-4" aria-hidden="true" />}
        />
        <SummaryStat
          label="No change"
          value={stats.unchanged}
          tone="flat"
          icon={<Equal className="h-4 w-4" aria-hidden="true" />}
        />
      </div>
    </aside>
  );
}
