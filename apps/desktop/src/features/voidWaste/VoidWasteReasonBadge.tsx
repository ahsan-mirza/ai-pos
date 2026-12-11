export function VoidWasteReasonBadge({ reason }: { reason: string }) {
  if (!reason.trim()) return <span className="text-zinc-400">—</span>;
  return (
    <span className="inline-flex max-w-[12rem] truncate rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
      {reason}
    </span>
  );
}
