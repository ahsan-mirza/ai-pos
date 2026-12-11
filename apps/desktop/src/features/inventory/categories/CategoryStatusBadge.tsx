import { Check, Pause } from "lucide-react";

export function CategoryStatusBadge({ active }: { active: boolean }) {
  if (active) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <Check className="h-3 w-3" aria-hidden="true" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-orange-800 dark:bg-orange-500/15 dark:text-orange-200">
      <Pause className="h-3 w-3" aria-hidden="true" />
      Inactive
    </span>
  );
}
