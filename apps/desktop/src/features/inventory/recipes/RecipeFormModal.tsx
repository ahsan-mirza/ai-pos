import type { RecipeInput } from "@ai-pos/shared-types";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { inventoryApi, inventoryError, type ProductRow, type RecipeDetail } from "../api";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { RecipeCostSummary } from "./RecipeCostSummary";
import { RecipeIngredientEditor } from "./RecipeIngredientEditor";
import { RecipeMenuItemAssignment } from "./RecipeMenuItemAssignment";
import { RecipeYieldEditor } from "./RecipeYieldEditor";
import { buildRecipeInput, draftsFromRecipe, validateRecipeDraft, type LineDraft } from "./recipeMetrics";

export function RecipeFormModal({
  dish,
  existing,
  storeId,
  online,
  currency,
  existingProductIds,
  onClose,
  onSave,
}: {
  dish: ProductRow | null;
  existing: RecipeDetail | null;
  storeId: string | null;
  online: boolean;
  currency: string;
  existingProductIds: ReadonlySet<string>;
  onClose: () => void;
  onSave: (productId: string, body: RecipeInput) => Promise<void>;
}) {
  const [selectedDish, setSelectedDish] = useState<ProductRow | null>(dish);
  const [yieldQuantity, setYieldQuantity] = useState(
    String(existing?.yield_quantity ?? (dish?.sold_by_weight ? 1000 : 1)),
  );
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [lines, setLines] = useState<LineDraft[]>(() => draftsFromRecipe(existing));
  const [ingredients, setIngredients] = useState<ProductRow[]>([]);
  const [preview, setPreview] = useState<RecipeDetail | null>(existing);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const soldByWeight = Boolean(selectedDish?.sold_by_weight ?? existing?.sold_by_weight);
  const priceCents = selectedDish?.price_cents ?? existing?.price_cents ?? 0;
  const title = existing ? `Edit ${existing.product_name}` : selectedDish ? `Recipe: ${selectedDish.name}` : "New recipe";

  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    void Promise.all([
      inventoryApi.products({ limit: 200, store_id: storeId, is_ingredient: 1 }).catch(() => [] as ProductRow[]),
      inventoryApi.products({ limit: 200, store_id: storeId }).catch(() => [] as ProductRow[]),
    ]).then(([marked, all]) => {
      if (cancelled) return;
      const preferred = marked.length > 0 ? marked : all;
      const byId = new Map(preferred.map((product) => [product.id, product]));
      setIngredients([...byId.values()]);
    });
    return () => {
      cancelled = true;
    };
  }, [online, storeId]);

  const body = useMemo(
    () => buildRecipeInput({ yieldQuantity, notes, lines }),
    [lines, notes, yieldQuantity],
  );

  useEffect(() => {
    if (!online || !selectedDish || body === null) return;
    const timer = window.setTimeout(() => {
      void inventoryApi
        .previewRecipe(selectedDish.id, body)
        .then((next) => {
          setPreview(next);
          setError(null);
        })
        .catch((caught) => setError(inventoryError(caught, "Could not cost the recipe.")));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [body, online, selectedDish]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!online || busy || !selectedDish) return;
    const problem = validateRecipeDraft({ yieldQuantity, lines });
    if (problem) {
      setError(problem);
      return;
    }
    if (body === null) {
      setError("Complete the yield and ingredient lines before saving.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(selectedDish.id, body);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this recipe.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <Drawer
      title={title}
      wide
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" form="recipe-form" disabled={busy || !online || !selectedDish || body === null}>
            {busy ? "Saving…" : "Save recipe"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="recipe-form" className="space-y-5" onSubmit={(event) => void save(event)}>
        <p className="text-sm text-zinc-500">
          Ingredients deducted when the dish is sold at the till. Previewing or saving does not move stock.
        </p>
        {!online ? <Banner tone="info">Recipe changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}

        <RecipeMenuItemAssignment
          storeId={storeId}
          online={online}
          existingProductIds={existingProductIds}
          selected={selectedDish}
          onSelect={(next) => {
            if (existing) return;
            setSelectedDish(next);
            setYieldQuantity(String(next.sold_by_weight ? 1000 : 1));
            setPreview(null);
          }}
        />

        {selectedDish ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_14rem]">
            <div className="space-y-4">
              <RecipeYieldEditor value={yieldQuantity} soldByWeight={soldByWeight} onChange={setYieldQuantity} />
              <RecipeIngredientEditor
                lines={lines}
                ingredients={ingredients.filter((item) => item.id !== selectedDish.id)}
                preview={preview}
                currency={currency}
                onChange={setLines}
              />
              <Field label="Notes for the kitchen" hint="Optional. Max 500 characters.">
                <input
                  className={control}
                  value={notes}
                  maxLength={500}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </Field>
            </div>
            <RecipeCostSummary
              preview={preview}
              currency={currency}
              soldByWeight={soldByWeight}
              priceCents={priceCents}
            />
          </div>
        ) : null}
      </form>
    </Drawer>
  );
}
