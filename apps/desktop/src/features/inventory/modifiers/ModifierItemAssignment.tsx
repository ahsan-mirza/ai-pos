import type { ModifierGroup } from "@ai-pos/shared-types";
import { useMemo, useState } from "react";
import type { ProductRow } from "../api";
import { Banner, Field, control } from "../ui";
import { assignedItemCount } from "./modifierMetrics";

/** Product checkboxes for create/edit — links via PUT /menu/products/{id}/modifier-groups. */
export function ModifierItemAssignment({
  products,
  linked,
  onChange,
}: {
  products: readonly ProductRow[];
  linked: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}) {
  const [filter, setFilter] = useState("");
  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return products
      .filter((product) => product.is_active !== false)
      .filter((product) => needle === "" || `${product.name} ${product.sku}`.toLowerCase().includes(needle))
      .slice(0, 80);
  }, [filter, products]);

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Offered on</h3>
      <Field label="Find menu items">
        <input
          className={control}
          value={filter}
          placeholder="Search by name or SKU"
          onChange={(event) => setFilter(event.target.value)}
        />
      </Field>
      <div className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border border-zinc-200 p-2 sm:grid-cols-2 dark:border-zinc-700">
        {visible.map((product) => (
          <label
            key={product.id}
            className="flex min-h-11 items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--pos-accent,#f97316)]"
              checked={linked.has(product.id)}
              onChange={(event) => {
                const next = new Set(linked);
                if (event.target.checked) next.add(product.id);
                else next.delete(product.id);
                onChange(next);
              }}
            />
            <span className="min-w-0 truncate">{product.name}</span>
          </label>
        ))}
        {visible.length === 0 ? <p className="px-2 py-3 text-sm text-zinc-500">No eligible menu items match.</p> : null}
      </div>
      <p className="text-xs text-zinc-500">{linked.size} selected. Modifiers are not separate products or portions.</p>
    </div>
  );
}

/** Dependency summary when deletion needs attention or the user inspects assignments. */
export function ModifierAssignmentSummary({
  group,
  productNames,
}: {
  group: ModifierGroup;
  productNames: ReadonlyMap<string, string>;
}) {
  const count = assignedItemCount(group);
  const ids = group.product_ids ?? [];
  return (
    <div className="space-y-3">
      <Banner tone="info">
        Deleting a modifier group never cascade-deletes menu items, recipes, ingredients, or historical order lines.
      </Banner>
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        {count === 0
          ? "This group is not offered on any menu item."
          : count === 1
            ? "1 menu item still offers this group."
            : `${count} menu items still offer this group.`}
      </p>
      {ids.length > 0 ? (
        <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 px-3 py-3 text-sm dark:border-zinc-700">
          {ids.map((id) => (
            <li key={id} className="truncate text-zinc-700 dark:text-zinc-200">
              {productNames.get(id) ?? id}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
