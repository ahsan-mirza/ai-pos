/**
 * Item selection for replenishment is driven by the canonical run suggestions.
 * Manual free-form item pickers are not part of the replenishment API.
 */
export function ReplenishmentItemSelector({ hint = "Suggestions come from Calculate / Create Replenishment." }: { hint?: string }) {
  return (
    <p className="text-sm text-zinc-500" data-replenishment="item-selector">
      {hint}
    </p>
  );
}
