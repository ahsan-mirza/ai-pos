import type { DraftLine } from "../documentLines";

/** Estimated impact before create — does not mutate stock. */
export function TransferStockPreview({
  sourceLabel,
  destinationLabel,
  lines,
}: {
  sourceLabel: string;
  destinationLabel: string;
  lines: readonly DraftLine[];
}) {
  const filled = lines.filter((line) => line.productId && Number(line.quantity) > 0);
  const totalQty = filled.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);

  return (
    <div
      className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-3 text-sm text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100"
      data-transfers="stock-preview"
      role="status"
    >
      <p className="font-semibold">Review before requesting</p>
      <ul className="mt-2 space-y-1 text-xs sm:text-sm">
        <li>
          {filled.length} item{filled.length === 1 ? "" : "s"} · {totalQty || "—"} units
        </li>
        <li>
          From <strong>{sourceLabel || "—"}</strong> → <strong>{destinationLabel || "—"}</strong>
        </li>
        <li>Stock is reserved at the source on create, leaves when shipped, and arrives when received.</li>
      </ul>
    </div>
  );
}
