import { Building2, Globe2, Tags, User, Users } from "lucide-react";
import { formatDate } from "@ai-pos/ui";
import type { PriceListRow as PriceListRowType } from "../api";
import { eligibilityLabel, formatValidity, scopeLabel } from "./priceListMetrics";

const SCOPE_ICON = {
  global: Globe2,
  store: Building2,
  group: Users,
  customer: User,
} as const;

const SCOPE_TONE: Record<string, string> = {
  global: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  store: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  group: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  customer: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
};

export function PriceListNameCell({ row }: { row: PriceListRowType }) {
  const scope = row.scope in SCOPE_ICON ? (row.scope as keyof typeof SCOPE_ICON) : "global";
  const Icon = SCOPE_ICON[scope] ?? Tags;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${SCOPE_TONE[scope] ?? SCOPE_TONE.global}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 truncate font-semibold text-zinc-900 dark:text-zinc-50">{row.name}</span>
    </span>
  );
}

export function PriceListTypeBadge({ row }: { row: PriceListRowType }) {
  const scope = String(row.scope);
  return (
    <span className={`inline-flex h-8 items-center rounded-full px-2.5 text-xs font-semibold ${SCOPE_TONE[scope] ?? SCOPE_TONE.global}`}>
      {scopeLabel(scope)}
    </span>
  );
}

export function PriceListValidityCell({ row }: { row: PriceListRowType }) {
  return <span className="text-sm text-zinc-700 dark:text-zinc-200">{formatValidity(row, formatDate)}</span>;
}

export function PriceListEligibilityCell({ row }: { row: PriceListRowType }) {
  return <span className="text-sm text-zinc-700 dark:text-zinc-200">{eligibilityLabel(row)}</span>;
}
