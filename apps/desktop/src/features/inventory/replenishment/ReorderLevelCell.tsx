import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { needQuantity } from "./replenishmentMetrics";

/**
 * Suggestion DTO has no min_reorder_level column.
 * Show forecast+safety need from the canonical calculation instead of inventing a reorder level.
 */
export function ReorderLevelCell({ row }: { row: ReplenishmentSuggestion }) {
  const need = needQuantity(row);
  return (
    <div className="text-end text-sm tabular-nums" data-replenishment="reorder-level" title="Forecast + safety stock">
      <p className="font-medium">{need}</p>
      <p className="text-xs text-zinc-500">Need</p>
    </div>
  );
}
