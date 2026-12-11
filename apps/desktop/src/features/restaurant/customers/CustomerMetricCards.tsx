import { formatMoney } from "@ai-pos/shared-types";
import { AlertTriangle, Building2, Wallet } from "lucide-react";
import type { DirectoryStats } from "../customerDirectory";
import { CustomerMetricCard, CustomerMetricMoney } from "./CustomerMetricCard";

export function CustomerMetricCards({
  stats,
  currency,
  showWholesale = true,
}: {
  stats: DirectoryStats;
  currency: string;
  showWholesale?: boolean;
}) {
  return (
    <section className="grid gap-4 md:grid-cols-3" aria-label="Customer account metrics" data-customers="metrics">
      <CustomerMetricCard
        tone="dark"
        icon={Wallet}
        label="Receivables on account"
        value={<CustomerMetricMoney cents={stats.receivable} currency={currency} />}
        hint={`${stats.utilisation}% of extended credit in use`}
      />
      <CustomerMetricCard
        tone="accent"
        icon={AlertTriangle}
        label="Overdue debt"
        value={<CustomerMetricMoney cents={stats.overdue} currency={currency} />}
        hint={`${stats.overdueAccounts} ${stats.overdueAccounts === 1 ? "account is" : "accounts are"} past their terms`}
      />
      {showWholesale ? (
        <CustomerMetricCard
          tone="light"
          icon={Building2}
          label="Wholesale accounts"
          value={<p className="text-4xl font-semibold tabular-nums">{stats.wholesale}</p>}
          hint={`${stats.retail} retail profiles listed`}
        />
      ) : (
        <CustomerMetricCard
          tone="light"
          icon={Building2}
          label="Customer profiles"
          value={<p className="text-4xl font-semibold tabular-nums">{stats.retail + stats.wholesale}</p>}
          hint={`${formatMoney(stats.receivable, currency)} on account`}
        />
      )}
    </section>
  );
}
