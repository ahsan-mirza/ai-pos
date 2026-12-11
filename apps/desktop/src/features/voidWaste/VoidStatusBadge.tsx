import { Ban } from "lucide-react";

export function VoidStatusBadge({ label = "Void" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
      <Ban size={12} aria-hidden="true" />
      {label}
    </span>
  );
}
