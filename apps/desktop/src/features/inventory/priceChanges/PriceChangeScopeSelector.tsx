import { useEffect, useState } from "react";
import { useDebouncedSearch } from "../../../components/shell/posControls";
import { inventoryApi, type ProductRow } from "../api";
import { money } from "../resource";
import { Field, control } from "../ui";

/** Product multi-select for a scheduled change (no category/branch/customer scopes on this API). */
export function PriceChangeScopeSelector({
  storeId,
  online,
  selectedIds,
  onPick,
}: {
  storeId: string | null;
  online: boolean;
  selectedIds: readonly string[];
  onPick: (product: ProductRow) => void;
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
        if (!cancelled) setHits(rows.map((hit) => hit.product).filter((product) => !selectedIds.includes(product.id)));
      })
      .catch(() => {
        if (!cancelled) setHits([]);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, online, selectedIds, storeId]);

  return (
    <div data-price-change-scope="products">
      <Field label="Add product">
        <input
          className={control}
          value={q}
          placeholder="Search products by name or SKU"
          onChange={(event) => setQ(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              flush();
            }
          }}
        />
      </Field>
      {hits.length > 0 ? (
        <ul className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          {hits.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900"
                onClick={() => {
                  onPick(product);
                  setQ("");
                  setHits([]);
                }}
              >
                <span>
                  {product.sku} · {product.name}
                </span>
                <span className="tabular-nums text-zinc-500">{money(product.price_cents)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
