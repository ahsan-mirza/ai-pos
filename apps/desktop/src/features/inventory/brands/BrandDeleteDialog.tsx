import type { BrandRow } from "../api";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";

/** Confirms deletion when the brand has no product/model dependencies. */
export function BrandDeleteDialog({
  brand,
  online,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  brand: BrandRow;
  online: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Drawer
      title={`Delete ${brand.name}?`}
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
        {!online ? <Banner tone="info">Brand changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          This removes the brand record only. Products, models, and sales history are never cascade-deleted.
        </p>
      </div>
    </Drawer>
  );
}
