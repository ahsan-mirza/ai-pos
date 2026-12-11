import { useEffect, useState } from "react";
import { useDebouncedSearch } from "../../../components/shell/posControls";
import { inventoryApi, type ProductRow, type RecipeDetail } from "../api";
import { Banner, Drawer, Field, control } from "../ui";
import { money } from "../resource";

/**
 * Assigns a recipe to exactly one menu item (canonical 1:1 product_id model).
 * New recipes pick a dish; existing recipes keep the dish fixed.
 */
export function RecipeMenuItemAssignment({
  storeId,
  online,
  existingProductIds,
  selected,
  onSelect,
}: {
  storeId: string | null;
  online: boolean;
  existingProductIds: ReadonlySet<string>;
  selected: ProductRow | null;
  onSelect: (dish: ProductRow) => void;
}) {
  const [q, setQ] = useState("");
  const { debounced, flush } = useDebouncedSearch(q);
  const [hits, setHits] = useState<ProductRow[]>([]);

  useEffect(() => {
    const query = debounced.trim();
    if (!online || query.length < 2) {
      setHits([]);
      return;
    }
    let cancelled = false;
    void inventoryApi
      .searchProducts(query, storeId)
      .then((rows) => {
        if (cancelled) return;
        setHits(
          rows
            .map((hit) => hit.product)
            .filter((product) => !existingProductIds.has(product.id) || selected?.id === product.id),
        );
      })
      .catch(() => {
        if (!cancelled) setHits([]);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, existingProductIds, online, selected?.id, storeId]);

  if (selected) {
    return (
      <div className="rounded-xl border border-zinc-200 px-3 py-3 dark:border-zinc-700">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Menu item</p>
        <p className="mt-1 font-medium text-zinc-900 dark:text-zinc-50">
          {selected.sku ? `${selected.sku} · ` : ""}
          {selected.name}
        </p>
        <p className="text-xs text-zinc-500">Portions share this recipe. Modifiers stay separate.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Banner tone="info">Choose the dish this recipe belongs to. One recipe per menu item.</Banner>
      <Field label="Find menu item">
        <input
          className={control}
          value={q}
          autoFocus
          placeholder="Search dishes by name or SKU"
          onChange={(event) => setQ(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              flush();
            }
          }}
        />
      </Field>
      <ul className="max-h-56 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {hits.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900"
              onClick={() => onSelect(product)}
            >
              <span className="min-w-0 truncate">
                {product.sku} · {product.name}
              </span>
              <span className="shrink-0 tabular-nums text-zinc-500">{money(product.price_cents)}</span>
            </button>
          </li>
        ))}
        {hits.length === 0 && debounced.trim().length >= 2 ? (
          <li className="px-3 py-4 text-sm text-zinc-500">No eligible menu items matched.</li>
        ) : null}
      </ul>
    </div>
  );
}

/** Drawer used when starting New Recipe before the form opens. */
export function RecipeDishPickerDrawer({
  storeId,
  online,
  existing,
  onClose,
  onPick,
}: {
  storeId: string | null;
  online: boolean;
  existing: readonly RecipeDetail[];
  onClose: () => void;
  onPick: (dish: ProductRow) => void;
}) {
  const [dish, setDish] = useState<ProductRow | null>(null);
  const existingIds = new Set(existing.map((recipe) => recipe.product_id));

  return (
    <Drawer title="New recipe" onClose={onClose}>
      <RecipeMenuItemAssignment
        storeId={storeId}
        online={online}
        existingProductIds={existingIds}
        selected={dish}
        onSelect={(next) => {
          setDish(next);
          onPick(next);
        }}
      />
    </Drawer>
  );
}
