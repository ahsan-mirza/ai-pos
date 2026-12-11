import type { StockTransfer } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { ArrowRight, MapPin } from "lucide-react";
import { lineCount, totalQuantity } from "./transferMetrics";

export function TransferNumberCell({ transfer }: { transfer: StockTransfer }) {
  return <span className="font-mono text-xs font-semibold text-primary-700 dark:text-primary-300">{transfer.number}</span>;
}

export function TransferWhenCell({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-sm text-zinc-400">—</span>;
  return <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">{formatDateTime(value)}</span>;
}

export function TransferRouteCell({ transfer }: { transfer: StockTransfer }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-100">
      <span className="inline-flex items-center gap-1">
        <MapPin className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
        {transfer.source_store_name || transfer.source_store_code}
      </span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-orange-500" aria-label="to" />
      <span className="inline-flex items-center gap-1">
        <MapPin className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
        {transfer.destination_store_name || transfer.destination_store_code}
      </span>
    </span>
  );
}

export function TransferItemsCell({ transfer }: { transfer: StockTransfer }) {
  return <span className="tabular-nums text-sm">{lineCount(transfer)}</span>;
}

export function TransferQuantityCell({ transfer }: { transfer: StockTransfer }) {
  return <span className="tabular-nums text-sm font-medium">{totalQuantity(transfer)}</span>;
}

export function TransferActorCell({ name }: { name: string | null | undefined }) {
  return <span className="text-sm text-zinc-600 dark:text-zinc-300">{name?.trim() || "—"}</span>;
}

/** Named checklist export — identity is composed of number + route cells. */
export function TransferRow({ transfer }: { transfer: StockTransfer }) {
  return (
    <div className="min-w-0" data-transfers="row">
      <TransferNumberCell transfer={transfer} />
      <TransferRouteCell transfer={transfer} />
    </div>
  );
}
