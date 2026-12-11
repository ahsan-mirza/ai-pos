import type { RecipeInput } from "@ai-pos/shared-types";
import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import { useBusinessCurrency } from "../../checkout/currency";
import { inventoryApi, inventoryError, type ProductRow, type RecipeDetail } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { RecipeDeleteDialog } from "./RecipeDeleteDialog";
import { recipeTableFilters } from "./RecipeFilterDrawer";
import { RecipeFormModal } from "./RecipeFormModal";
import { RecipeDishPickerDrawer } from "./RecipeMenuItemAssignment";
import { RecipesDataTable } from "./RecipesDataTable";
import { RecipesPageHeader } from "./RecipesPageHeader";
import { RecipesToolbar } from "./RecipesToolbar";
import {
  EMPTY_RECIPE_FILTERS,
  filterRecipes,
  recipePageCopy,
  recipesApplicable,
  recipesForActiveProfile,
  type RecipeFilters,
} from "./recipeMetrics";

export function RecipesPanel(access: WorkspaceAccess) {
  const { available, enabled } = useCapabilities();
  const currency = useBusinessCurrency();
  const load = useCallback(() => inventoryApi.recipes(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<RecipeFilters>(EMPTY_RECIPE_FILTERS);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<{ dish: ProductRow; existing: RecipeDetail | null } | null>(null);
  const [deleting, setDeleting] = useState<RecipeDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = Boolean(access.online && (access.manage || access.catalogAdmin));
  const applicable = recipesApplicable(access.profile, enabled);
  const copy = recipePageCopy(access.profile);
  const scoped = useMemo(
    () => recipesForActiveProfile(data ?? [], access.profile, available, enabled),
    [access.profile, available, data, enabled],
  );
  const visible = useMemo(() => filterRecipes(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(() => recipeTableFilters(filters, setFilters), [filters]);
  const existingProductIds = useMemo(
    () => new Set(scoped.map((recipe) => recipe.product_id)),
    [scoped],
  );

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function saveRecipe(productId: string, body: RecipeInput) {
    try {
      await inventoryApi.saveRecipe(productId, body);
      setEditing(null);
      notice("Recipe saved.");
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not save this recipe."));
    }
  }

  async function confirmDelete() {
    if (!deleting || !access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.deleteRecipe(deleting.product_id);
      setDeleting(null);
      notice(`Recipe for ${deleting.product_name} was deleted.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not delete the recipe."));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Recipes stay hidden until the tenant profile is verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Recipes are not enabled for this business type.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <RecipesPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={canWrite}
        online={access.online}
        onAdd={() => setPicking(true)}
      />

      <Banner tone="info">
        Recipes deduct ingredients when the dish is sold. Saving or previewing a recipe does not move stock.
      </Banner>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <RecipesDataTable
        rows={visible}
        currency={currency}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        canWrite={canWrite}
        online={access.online}
        busy={busy}
        onEdit={(recipe) =>
          setEditing({
            dish: {
              id: recipe.product_id,
              sku: "",
              name: recipe.product_name,
              price_cents: recipe.price_cents,
              sold_by_weight: recipe.sold_by_weight,
            },
            existing: recipe,
          })
        }
        onDelete={(recipe) => {
          setActionError(null);
          setDeleting(recipe);
        }}
        toolbarActions={<RecipesToolbar onRefresh={reload} />}
      />

      {picking ? (
        <RecipeDishPickerDrawer
          storeId={access.storeId}
          online={access.online}
          existing={scoped}
          onClose={() => setPicking(false)}
          onPick={(dish) => {
            setPicking(false);
            const existing = scoped.find((recipe) => recipe.product_id === dish.id) ?? null;
            setEditing({ dish, existing });
          }}
        />
      ) : null}

      {editing ? (
        <RecipeFormModal
          dish={editing.dish}
          existing={editing.existing}
          storeId={access.storeId}
          online={access.online}
          currency={currency}
          existingProductIds={existingProductIds}
          onClose={() => setEditing(null)}
          onSave={saveRecipe}
        />
      ) : null}

      {deleting ? (
        <RecipeDeleteDialog
          recipe={deleting}
          online={access.online}
          busy={busy}
          error={actionError}
          onClose={() => {
            setDeleting(null);
            setActionError(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </section>
  );
}
