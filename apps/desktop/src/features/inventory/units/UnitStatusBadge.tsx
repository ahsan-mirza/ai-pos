export function UnitStatusBadge({
  active,
  system,
}: {
  active: boolean;
  system?: boolean;
}) {
  if (system) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-sky-800 dark:bg-sky-500/15 dark:text-sky-200">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" aria-hidden="true" />
        System
      </span>
    );
  }
  if (active) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" aria-hidden="true" />
      Inactive
    </span>
  );
}
