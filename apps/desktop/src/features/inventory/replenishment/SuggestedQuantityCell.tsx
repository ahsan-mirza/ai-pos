import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";

export function SuggestedQuantityCell({
  row,
  editableQty,
  onChange,
}: {
  row: ReplenishmentSuggestion;
  editableQty?: string;
  onChange?: (value: string) => void;
}) {
  if (row.status === "PENDING" && onChange && editableQty !== undefined) {
    return (
      <input
        className="box-border h-11 w-24 rounded-xl border border-zinc-300 bg-white px-2 text-end text-sm tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
        inputMode="numeric"
        aria-label={`Order quantity for ${row.product_name}`}
        value={editableQty}
        data-replenishment="suggested-qty"
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        onClick={(event) => event.stopPropagation()}
      />
    );
  }

  return (
    <span
      className="inline-flex min-h-8 items-center justify-end rounded-lg bg-sky-50 px-2.5 text-sm font-semibold tabular-nums text-sky-800 dark:bg-sky-500/15 dark:text-sky-200"
      data-replenishment="suggested-qty"
    >
      {row.suggested_qty}
    </span>
  );
}
