import { Layers } from "lucide-react";

/**
 * Measurement type for the canonical pack model.
 * All catalogue units convert to PIECE counts — Weight/Volume UoM are not on this API.
 */
export function UnitTypeBadge({ factor }: { factor: number }) {
  const label = factor === 1 ? "Count" : "Pack";
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold text-orange-800 dark:bg-orange-500/15 dark:text-orange-200">
      <Layers className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}
