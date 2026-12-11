import { formatMoney, type CustomerStatement } from "@ai-pos/shared-types";
import { AlertCircle, FileText, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function CustomerFinancialSummary({
  statement,
  currency,
}: {
  statement: CustomerStatement;
  currency: string;
}) {
  const outstanding = statement.customer.current_balance_cents;
  const creditLeft = statement.customer.available_credit_cents;
  return (
    <div
      className="grid grid-cols-2 gap-2"
      data-customers="financial-summary"
    >
      <Metric icon={FileText} label="Purchased" value={formatMoney(statement.total_invoiced_cents, currency)} />
      <Metric icon={Wallet} label="Paid" value={formatMoney(statement.total_paid_cents, currency)} />
      <Metric
        icon={AlertCircle}
        label="Outstanding"
        value={formatMoney(outstanding, currency)}
        tone={outstanding > 0 ? "due" : "plain"}
      />
      <Metric
        label="Credit left"
        value={formatMoney(creditLeft, currency)}
        tone={creditLeft < 0 ? "emphasis" : "plain"}
      />
    </div>
  );
}

function Metric({
  label,
  value,
  tone = "plain",
  icon: Icon,
}: {
  label: string;
  value: string;
  tone?: "plain" | "due" | "emphasis";
  icon?: LucideIcon;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between gap-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        {Icon ? <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" /> : null}
      </div>
      <p
        className={`mt-1 text-sm font-semibold tabular-nums ${
          tone === "due"
            ? "text-accent"
            : tone === "emphasis"
              ? "text-zinc-900 dark:text-zinc-50"
              : "text-zinc-800 dark:text-zinc-100"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
