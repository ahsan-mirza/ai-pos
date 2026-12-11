import type { ReactNode } from "react";

export function ExpenseMetricCard({
  label,
  value,
  hint,
  tone = "panel",
  footer,
  actions,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "navy" | "primary" | "panel";
  footer?: ReactNode;
  actions?: ReactNode;
}) {
  const surface =
    tone === "navy"
      ? "bg-[#0D1B2A] text-white"
      : tone === "primary"
        ? "bg-primary text-white"
        : "border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";
  const muted = tone === "panel" ? "text-zinc-500 dark:text-zinc-400" : "text-white/70";

  return (
    <article className={`relative overflow-hidden rounded-2xl p-5 ${surface}`} data-expenses="metric-card">
      <div className="flex items-start justify-between gap-3">
        <p className={`text-sm font-medium ${muted}`}>{label}</p>
        {actions}
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      {hint ? <p className={`mt-2 text-xs ${muted}`}>{hint}</p> : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </article>
  );
}
