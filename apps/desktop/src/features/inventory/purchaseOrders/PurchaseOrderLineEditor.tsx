import { Plus, Trash2 } from "lucide-react";
import { blankLine, type DraftLine } from "../documentLines";
import { QuietButton, control } from "../ui";
import { PurchaseOrderItemSelector } from "./PurchaseOrderItemSelector";

function nextKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `line-${Date.now()}`;
}

export function PurchaseOrderLineEditor({
  lines,
  onChange,
  storeId,
  online,
  itemLabel,
}: {
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  storeId: string | null;
  online: boolean;
  itemLabel: string;
}) {
  function update(key: string, patch: Partial<DraftLine>) {
    onChange(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Lines</h3>
      {lines.map((line) => (
        <div key={line.key} className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
          <PurchaseOrderItemSelector
            storeId={storeId}
            online={online}
            value={line.productId}
            onChange={(productId) => update(line.key, { productId })}
            label={itemLabel}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Quantity</span>
              <input
                className={control}
                inputMode="numeric"
                value={line.quantity}
                onChange={(event) => update(line.key, { quantity: event.target.value.replace(/[^\d]/g, "") })}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Unit cost</span>
              <input
                className={control}
                inputMode="decimal"
                value={line.cost}
                onChange={(event) => update(line.key, { cost: event.target.value })}
              />
            </label>
          </div>
          <QuietButton onClick={() => onChange(lines.filter((item) => item.key !== line.key))} disabled={lines.length <= 1}>
            <span className="inline-flex items-center gap-1.5">
              <Trash2 size={14} aria-hidden="true" />
              Remove
            </span>
          </QuietButton>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...lines, blankLine(nextKey())])}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-orange-700 dark:text-orange-300"
      >
        <Plus size={15} aria-hidden="true" />
        Add line
      </button>
    </div>
  );
}
