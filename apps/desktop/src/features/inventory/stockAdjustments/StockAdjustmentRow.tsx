import { formatDateTime } from "@ai-pos/ui";
import { Package } from "lucide-react";
import type { MovementRow } from "../api";
import { quantityLabel, reasonLabel, shortReference } from "./adjustmentMetrics";

export function StockAdjustmentRowIdentity({ row }: { row: MovementRow }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
        <Package className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">{row.product_name}</span>
        <span className="block truncate font-mono text-[length:var(--pos-text-xs)] text-zinc-500">{row.sku}</span>
      </span>
    </span>
  );
}

export function AdjustmentReferenceCell({ row }: { row: MovementRow }) {
  return (
    <span className="font-mono text-sm tabular-nums text-zinc-800 dark:text-zinc-100" title={row.reference_id ?? undefined}>
      {shortReference(row.reference_id)}
    </span>
  );
}

export function AdjustmentWhenCell({ createdAt }: { createdAt: string }) {
  return <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">{formatDateTime(createdAt)}</span>;
}

export function AdjustmentQuantityCell({ quantity }: { quantity: number }) {
  return <span className="tabular-nums text-sm font-medium text-zinc-800 dark:text-zinc-100">{quantityLabel(quantity)}</span>;
}

export function AdjustmentReasonCell({ reasonCode }: { reasonCode: string | null | undefined }) {
  return <span className="text-sm text-zinc-700 dark:text-zinc-200">{reasonLabel(reasonCode)}</span>;
}

export function AdjustmentActorCell({ name }: { name: string | null }) {
  return <span className="text-sm text-zinc-700 dark:text-zinc-200">{name?.trim() || "—"}</span>;
}

/** Stable export name for the component checklist. */
export function StockAdjustmentRow({ row }: { row: MovementRow }) {
  return <StockAdjustmentRowIdentity row={row} />;
}
