export function ExpenseCategoryBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex max-w-full truncate rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
      {label}
    </span>
  );
}
