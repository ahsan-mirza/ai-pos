import type { PriceDraft } from "@ai-pos/shared-types";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { ui } from "../../../components/shell/tokens";
import { control } from "../ui";

/** Portion names, prices, order and active flags for one menu item (not separate products). */
export function PortionPricingEditor({
  rows,
  onChange,
}: {
  rows: PriceDraft[];
  onChange: (rows: PriceDraft[]) => void;
}) {
  function patch(index: number, part: Partial<PriceDraft>) {
    onChange(rows.map((row, at) => (at === index ? { ...row, ...part } : row)));
  }

  function move(index: number, delta: number) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(nextIndex, 0, moved);
    onChange(next);
  }

  return (
    <fieldset id="product-section-pricing" className="sm:col-span-2 scroll-mt-4">
      <legend className="text-sm font-medium">Pricing & Portions</legend>
      <p className="text-xs text-zinc-500">
        Leave the rows blank for a single price. Two or more names, such as Small Plate and Full Plate, are separate
        portions of this one item. The till asks the cashier to choose a portion. Modifiers stay separate.
      </p>
      <div className="mt-2 space-y-2">
        {rows.map((row, index) => (
          <div key={row.id ?? index} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2">
            <input
              className={control}
              aria-label={`Portion ${index + 1} name`}
              placeholder="Small Plate"
              value={row.name}
              onChange={(event) => patch(index, { name: event.target.value })}
            />
            <input
              className={control}
              aria-label={`Portion ${index + 1} price`}
              inputMode="decimal"
              placeholder="0.00"
              value={row.price}
              onChange={(event) => patch(index, { price: event.target.value })}
            />
            <div className="flex items-center gap-1">
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  aria-label={`Portion ${index + 1} active`}
                  checked={row.active !== false}
                  onChange={(event) => patch(index, { active: event.target.checked })}
                />
                Active
              </label>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10"
                aria-label={`Move portion ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10"
                aria-label={`Move portion ${index + 1} down`}
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 hover:bg-red-50 hover:text-red-700 dark:text-zinc-300 dark:hover:bg-red-500/10"
                aria-label={`Remove portion ${index + 1}`}
                onClick={() => onChange(rows.filter((_, itemIndex) => itemIndex !== index))}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        className={`${ui.iconButton} mt-2`}
        aria-label="Add portion"
        onClick={() => onChange([...rows, { name: "", price: "", active: true }])}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </fieldset>
  );
}
