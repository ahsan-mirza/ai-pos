import { Trash2 } from "lucide-react";

export function WasteStatusBadge({ label = "Waste" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800 dark:bg-orange-500/15 dark:text-orange-200">
      <Trash2 size={12} aria-hidden="true" />
      {label}
    </span>
  );
}
