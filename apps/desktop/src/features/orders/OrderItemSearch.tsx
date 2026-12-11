import { formatMoney, type ProductUpsert } from "@ai-pos/shared-types";
import { Search } from "lucide-react";

export function OrderItemSearch({
  query,
  onQueryChange,
  hits,
  currency,
  busy,
  onPick,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  hits: ProductUpsert[];
  currency: string;
  busy?: boolean;
  onPick: (product: ProductUpsert) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="relative block">
        <span className="sr-only">Find a menu item</span>
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Find a menu item"
          className="h-11 w-full rounded-2xl border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:border-primary focus:outline-none dark:border-white/10 dark:bg-zinc-900/60"
        />
      </label>
      <div className="grid grid-cols-2 gap-1.5">
        {hits.map((product) => (
          <button
            key={product.id}
            type="button"
            disabled={busy}
            onClick={() => onPick(product)}
            className="min-h-11 rounded-2xl border border-zinc-200 px-2.5 py-2 text-left text-xs hover:border-primary disabled:opacity-40 dark:border-white/10"
          >
            <span className="block truncate font-semibold">{product.name}</span>
            <span className="block tabular-nums text-zinc-500 dark:text-white/50">{formatMoney(product.price_cents, currency)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
