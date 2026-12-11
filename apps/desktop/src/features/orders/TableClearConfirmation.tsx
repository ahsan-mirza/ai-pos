import { tableDisplayNumber } from "@ai-pos/ui";
import { OrderNumberBadge } from "./OrderNumberBadge";

/** Permission-aware clear confirmation — never silently discards history. */
export function TableClearConfirmation({
  tableLabel,
  orderNumber,
  busy,
  onCancel,
  onConfirm,
}: {
  tableLabel: string | null;
  orderNumber: number;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const title = tableLabel ? `Clear Table ${tableDisplayNumber(tableLabel)}?` : "Clear this table?";
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal-card max-w-sm space-y-3" role="dialog" aria-modal="true" aria-labelledby="force-clear-title">
        <h2 id="force-clear-title" className="text-lg font-semibold">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          <OrderNumberBadge number={orderNumber} size="md" />
          <span className="text-sm text-zinc-600 dark:text-zinc-300">will be cancelled</span>
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          The order is voided through the existing orders service and the table becomes free. Order history and audit
          events are preserved — this does not delete sales or kitchen tickets already recorded.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="modal-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="box-border inline-flex h-11 items-center justify-center rounded-full bg-red-600 px-8 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40"
            disabled={busy}
            onClick={onConfirm}
          >
            Clear table
          </button>
        </div>
      </div>
    </div>
  );
}
