import { useId, useRef, useState } from "react";
import type { CategoryAssignedModel, CategoryRow } from "../api";
import { Banner, Field, FormModal, PrimaryButton, QuietButton, control } from "../ui";

/** Reassignment step when deleting a category that still has models/products. */
export function CategoryItemAssignment({
  category,
  models,
  destinations,
  online,
  onClose,
  onConfirm,
}: {
  category: CategoryRow;
  models: readonly CategoryAssignedModel[];
  destinations: readonly CategoryRow[];
  online: boolean;
  onClose: () => void;
  onConfirm: (destinationCategoryId: string, eventId: string) => Promise<void>;
}) {
  const labelId = useId();
  const eventId = useRef(
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `move-${Date.now()}`,
  );
  const [destinationId, setDestinationId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!online || busy) return;
    if (!destinationId) {
      setError("Choose a destination category.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(destinationId, eventId.current);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not move the assigned items.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <FormModal
      title={`Delete ${category.name}`}
      subtitle="Assigned models move into the matching sub-category on the destination, or its first active sub-category. Products, prices, and stock stay."
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton onClick={() => void confirm()} disabled={busy || !online || destinations.length === 0}>
            {busy ? "Moving…" : "Move & delete category"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-4">
        {!online ? <Banner tone="info">Category changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {destinations.length === 0 ? (
          <Banner tone="error">No other active category in this business can receive these items.</Banner>
        ) : null}
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {models.length === 1 ? "1 model is assigned." : `${models.length} models are assigned.`}
          {category.product_count > 0
            ? ` This category also reports ${category.product_count} product${category.product_count === 1 ? "" : "s"}.`
            : null}
        </p>
        <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700">
          {models.map((model) => (
            <li key={model.id}>
              <span className="font-medium">{model.brand_name}</span>
              <span className="text-zinc-600 dark:text-zinc-300"> {model.name}</span>
              <span className="text-zinc-400"> · {model.sub_category_name}</span>
            </li>
          ))}
        </ul>
        <Field label="Destination category" required>
          <select
            id={labelId}
            className={control}
            value={destinationId}
            aria-label="Destination category"
            onChange={(event) => setDestinationId(event.target.value)}
          >
            <option value="">Choose a category</option>
            {destinations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </FormModal>
  );
}
