import type { ModifierGroup } from "@ai-pos/shared-types";
import { useMemo, useState } from "react";
import { Field, control } from "../ui";
import { modifierKind, modifierKindLabel } from "../modifiers/modifierMetrics";

/** Assign existing modifier groups to this menu item. Empty selection means no modifiers. */
export function ProductModifiersSection({
  groups,
  selectedIds,
  onChange,
  blockedReason,
}: {
  groups: readonly ModifierGroup[];
  selectedIds: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
  /** Serialized / weighed items cannot take modifiers (API rule). */
  blockedReason?: string | null;
}) {
  const [filter, setFilter] = useState("");
  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return groups
      .filter((group) => group.is_active)
      .filter((group) => needle === "" || group.name.toLowerCase().includes(needle))
      .slice()
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  }, [filter, groups]);

  if (blockedReason) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-300">{blockedReason}</p>;
  }

  return (
    <div className="space-y-3">
      <Field label="Find modifier groups">
        <input
          className={control}
          value={filter}
          placeholder="Search by name"
          onChange={(event) => setFilter(event.target.value)}
          disabled={groups.length === 0}
        />
      </Field>
      {groups.length === 0 ? (
        <p className="text-sm text-zinc-500">
          No modifier groups yet. Create them under Inventory → Modifiers, then assign them here.
        </p>
      ) : (
        <div className="grid max-h-64 gap-1 overflow-y-auto rounded-xl border border-zinc-200 p-2 dark:border-zinc-700">
          {visible.map((group) => {
            const kind = modifierKindLabel(modifierKind(group));
            const optionCount = group.options.filter((option) => option.is_active).length;
            const required = group.min_select >= 1;
            return (
              <label
                key={group.id}
                className="flex min-h-11 items-start gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[var(--pos-accent,#f97316)]"
                  checked={selectedIds.has(group.id)}
                  onChange={(event) => {
                    const next = new Set(selectedIds);
                    if (event.target.checked) next.add(group.id);
                    else next.delete(group.id);
                    onChange(next);
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{group.name}</span>
                  <span className="block text-xs text-zinc-500">
                    {kind}
                    {required ? " · Required" : " · Optional"}
                    {` · ${optionCount} option${optionCount === 1 ? "" : "s"}`}
                  </span>
                </span>
              </label>
            );
          })}
          {visible.length === 0 ? (
            <p className="px-2 py-3 text-sm text-zinc-500">No active groups match.</p>
          ) : null}
        </div>
      )}
      <p className="text-xs text-zinc-500">
        {selectedIds.size === 0
          ? "No modifiers on this item. Cashiers will not see add-on choices."
          : selectedIds.size === 1
            ? "1 modifier group linked. Cashiers pick options when this item is sold."
            : `${selectedIds.size} modifier groups linked. Cashiers pick options when this item is sold.`}
      </p>
    </div>
  );
}
