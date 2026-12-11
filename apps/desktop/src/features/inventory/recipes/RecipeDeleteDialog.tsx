import type { RecipeDetail } from "../api";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";
import { ingredientCount, yieldLabel } from "./recipeMetrics";

export function RecipeDeleteDialog({
  recipe,
  online,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  recipe: RecipeDetail;
  online: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const lines = ingredientCount(recipe);

  return (
    <Drawer
      title={`Delete recipe for ${recipe.product_name}?`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton onClick={onConfirm} disabled={busy || !online}>
            {busy ? "Deleting…" : "Delete recipe"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-4">
        {!online ? <Banner tone="info">Recipe changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <Banner tone="info">
          Deleting a recipe never cascade-deletes ingredients, menu items, stock, or completed sales. Past tickets keep
          the ingredient snapshots already printed.
        </Banner>
        <ul className="space-y-2 rounded-xl border border-zinc-200 px-3 py-3 text-sm dark:border-zinc-700">
          <li className="flex justify-between gap-3">
            <span className="text-zinc-600 dark:text-zinc-300">Menu item</span>
            <span className="max-w-[14rem] truncate font-semibold">{recipe.product_name}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-zinc-600 dark:text-zinc-300">Yield</span>
            <span className="font-semibold tabular-nums">{yieldLabel(recipe)}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-zinc-600 dark:text-zinc-300">Ingredients</span>
            <span className="font-semibold tabular-nums">{lines}</span>
          </li>
        </ul>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          After removal, sales draw the dish&apos;s own stock again instead of recipe ingredients (unless sell-without-recipe
          rules say otherwise).
        </p>
      </div>
    </Drawer>
  );
}
