import { useEffect, useState } from "react";
import { useDebouncedSearch } from "../../../components/shell/posControls";
import { inventoryApi, type ProductRow } from "../api";
import { money } from "../resource";
import { Field, control } from "../ui";

export function PriceListProductSelector({
  storeId,
  online,
  existingIds,
  onPick,
}: {
  storeId: string | null;
  online: boolean;
  existingIds: ReadonlySet<string>;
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
        if (!cancelled) setHits(rows.map((hit) => hit.product));
      })
      .catch(() => {
        if (!cancelled) setHits([]);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, online, storeId]);

  return (
    <div className="space-y-2">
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
        <ul className="max-h-40 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          {hits.map((product) => {
            const taken = existingIds.has(product.id);
            return (
              <li key={product.id}>
                <button
                  type="button"
                  disabled={taken}
                  className="flex min-h-11 w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-zinc-900"
                  onClick={() => {
                    if (taken) return;
                    onPick(product);
                    setQ("");
                    setHits([]);
                  }}
                >
                  <span>
                    {product.sku} · {product.name}
                    {taken ? " (already on list)" : ""}
                  </span>
                  <span className="tabular-nums text-zinc-500">{money(product.price_cents)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
