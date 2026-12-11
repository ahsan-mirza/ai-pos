import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function CustomerMetricCard({
  label,
  value,
  hint,
  tone = "light",
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "dark" | "accent" | "light";
  icon?: LucideIcon;
}) {
  const surface =
    tone === "dark"
      ? "bg-zinc-900 text-white"
      : tone === "accent"
        ? "bg-accent text-white"
        : "border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50";
  const muted = tone === "light" ? "text-zinc-500" : tone === "accent" ? "text-white/80" : "text-white/60";
  const hintTone = tone === "light" ? "text-zinc-500" : tone === "accent" ? "text-white/80" : "text-white/50";

  return (
    <article className={`@container min-w-0 rounded-2xl p-5 sm:p-6 ${surface}`} data-customers="metric-card">
      <div className="flex items-start justify-between gap-2">
        <p className={`text-sm ${muted}`}>{label}</p>
        {Icon ? <Icon className={`h-4 w-4 shrink-0 ${muted}`} aria-hidden="true" /> : null}
      </div>
      <div className="mt-3 min-w-0">{value}</div>
      {hint ? <p className={`mt-2 text-xs ${hintTone}`}>{hint}</p> : null}
    </article>
  );
}

export function CustomerMetricMoney({ cents, currency }: { cents: number; currency: string }) {
  const amount = (Math.abs(cents) / 100).toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <p
      className="min-w-0 max-w-full text-3xl font-semibold leading-none tracking-tight tabular-nums"
      style={{ fontSize: "clamp(1.35rem, 11cqi, 2.25rem)" }}
      aria-label={`${currency} ${amount}`}
    >
      {cents < 0 ? "−" : ""}
      <sub className="bottom-0 mr-1 align-sub text-[0.42em] font-semibold leading-none tracking-normal">{currency}</sub>
      {amount}
    </p>
  );
}
