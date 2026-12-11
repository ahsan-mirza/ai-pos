/**
 * Units API has no description field on create/update.
 * This section keeps the design's third card without inventing persisted notes.
 */
export function UnitAdditionalDetails({ products = 0 }: { products?: number }) {
  return (
    <section
      className="space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50"
      data-unit-modal="additional"
    >
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Additional Details</h3>
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        Pack factor and code stay fixed after create so historical sales and stock stay valid. Deactivate a pack
        instead of deleting when products still reference it.
      </p>
      {products > 0 ? (
        <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
          {products} product{products === 1 ? "" : "s"} currently use this unit.
        </p>
      ) : (
        <p className="text-xs text-zinc-500">Optional free-text description is not supported by the Units API.</p>
      )}
    </section>
  );
}
