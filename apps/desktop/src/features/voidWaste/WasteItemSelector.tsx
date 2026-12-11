import type { ProductRow } from "../inventory/api";

export function WasteItemSelector({
  query,
  onQueryChange,
  hits,
  selectedLabel,
  onPick,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  hits: ProductRow[];
  selectedLabel: string;
  onPick: (product: ProductRow) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
        Product / ingredient
        <input
          className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-zinc-700 dark:bg-zinc-900"
          value={selectedLabel || query}
          placeholder="Search by name or SKU"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>
      {hits.length > 0 && !selectedLabel ? (
        <ul className="max-h-40 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
          {hits.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center px-3 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
                onClick={() => onPick(product)}
              >
                <span className="min-w-0 truncate font-medium">{product.name}</span>
                {product.sku ? <span className="ms-2 shrink-0 text-xs text-zinc-500">{product.sku}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
