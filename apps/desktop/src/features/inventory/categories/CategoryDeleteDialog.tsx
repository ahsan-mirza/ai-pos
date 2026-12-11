import type { CategoryRow } from "../api";
import { Banner, FormModal, PrimaryButton, QuietButton } from "../ui";

/**
 * Confirms deletion when there are no blocking model assignments.
 * Dependency-aware blocking with reassignment uses `CategoryItemAssignment`.
 */
export function CategoryDeleteDialog({
  category,
  online,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  category: CategoryRow;
  online: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const productCount = category.product_count ?? 0;
  const subCount = category.sub_categories?.length ?? 0;

  return (
    <FormModal
      title={`Delete ${category.name}?`}
      subtitle="This removes the category and its sub-categories. Products and sales history are never cascade-deleted."
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton onClick={onConfirm} disabled={busy || !online}>
            {busy ? "Deleting…" : "Delete"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-3">
        {!online ? <Banner tone="info">Category changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {subCount > 0
            ? `Deletes ${subCount} sub-categor${subCount === 1 ? "y" : "ies"}.`
            : "No sub-categories will be removed."}
          {productCount > 0
            ? ` ${productCount} linked product${productCount === 1 ? "" : "s"} must already be clear on the server or deletion will be refused.`
            : ""}
        </p>
      </div>
    </FormModal>
  );
}
