import type { ModifierGroup } from "@ai-pos/shared-types";
import { Layers } from "lucide-react";
import { activeOptionCount, assignedItemCount, selectionSummary } from "./modifierMetrics";

export function ModifierRowIdentity({ group }: { group: ModifierGroup }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
        <Layers className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{group.name}</span>
        <span className="block truncate text-[length:var(--pos-text-xs)] text-zinc-500">{selectionSummary(group)}</span>
      </span>
    </span>
  );
}

export function ModifierOptionCount({ group }: { group: ModifierGroup }) {
  const count = activeOptionCount(group);
  return (
    <span className="tabular-nums text-sm text-zinc-800 dark:text-zinc-100">
      {count === 0 ? "—" : `${count} option${count === 1 ? "" : "s"}`}
    </span>
  );
}

export function ModifierItemCount({ group }: { group: ModifierGroup }) {
  const count = assignedItemCount(group);
  return <span className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">{count}</span>;
}

/** Stable export name for the component checklist. */
export function ModifierRow({ group }: { group: ModifierGroup }) {
  return <ModifierRowIdentity group={group} />;
}
