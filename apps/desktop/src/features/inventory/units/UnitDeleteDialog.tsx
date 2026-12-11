import type { UnitRow } from "../api";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";

export function UnitDeleteDialog({
  unit,
  online,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  unit: UnitRow;
  online: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const products = unit.products ?? 0;
  const blocked = products > 0;

  return (
    <Drawer
      title={blocked ? `Cannot delete ${unit.name}` : `Delete ${unit.name}?`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            {blocked ? "Close" : "Cancel"}
          </QuietButton>
          {blocked ? null : (
            <PrimaryButton onClick={onConfirm} disabled={busy || !online}>
              {busy ? "Deleting…" : "Delete"}
            </PrimaryButton>
          )}
        </div>
      }
    >
      <div className="space-y-3">
        {!online ? <Banner tone="info">Unit changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {blocked ? (
          <>
            <Banner tone="info">
              {products === 1
                ? "1 product still lists this pack. Remove it from products first, or switch the unit off."
                : `${products} products still list this pack. Remove it from products first, or switch the unit off.`}
            </Banner>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Units never cascade-delete products, recipes, purchases, or sales. Historical sale lines that used this pack
              also block hard delete — switch the unit off instead.
            </p>
          </>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            This removes the custom pack definition. Built-in units cannot be deleted. Editing a unit later renames it; it
            does not rewrite old sales quantities.
          </p>
        )}
      </div>
    </Drawer>
  );
}
