import { Plus, Trash2 } from "lucide-react";
import { blankLine, type DraftLine } from "../documentLines";
import { QuietButton, control } from "../ui";
import { TransferItemSelector } from "./TransferItemSelector";

function nextKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `line-${Date.now()}`;
}

export function TransferLineEditor({
  lines,
  onChange,
  sourceStoreId,
  online,
  itemLabel,
}: {
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  sourceStoreId: string | null;
  online: boolean;
  itemLabel: string;
}) {
  function update(key: string, patch: Partial<DraftLine>) {
    onChange(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  const selectedIds = lines.map((line) => line.productId).filter(Boolean);

  return (
    <div className="space-y-3" data-transfers="line-editor">
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Items</h3>
      {lines.map((line) => (
        <div key={line.key} className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
          <TransferItemSelector
            storeId={sourceStoreId}
            online={online}
            value={line.productId}
            label={itemLabel}
            excludeIds={selectedIds.filter((id) => id !== line.productId)}
            onChange={(productId) => update(line.key, { productId })}
          />
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Quantity</span>
            <input
              className={control}
              inputMode="numeric"
              aria-label="Transfer quantity"
              value={line.quantity}
              onChange={(event) => update(line.key, { quantity: event.target.value.replace(/\D/g, "") })}
            />
          </label>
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
