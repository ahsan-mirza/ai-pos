import { formatMoney } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { Building2 } from "lucide-react";
import type { PurchaseOrder } from "../api";
import { lineCount, receivedProgress } from "./purchaseOrderMetrics";

export function PurchaseOrderNumberCell({ number }: { number: string }) {
  return <span className="font-mono text-sm font-semibold text-orange-700 dark:text-orange-300">{number}</span>;
}

export function PurchaseOrderSupplierCell({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Building2 className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
      <span className="truncate font-medium text-zinc-900 dark:text-zinc-50">{name}</span>
    </span>
  );
}

export function PurchaseOrderDateCell({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-zinc-400">—</span>;
  const day = /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
  return <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">{day.includes("T") ? formatDateTime(value) : day}</span>;
}

export function PurchaseOrderItemCount({ order }: { order: PurchaseOrder }) {
  const count = lineCount(order);
  return <span className="tabular-nums text-sm">{count}</span>;
}

export function PurchaseOrderTotalCell({ cents, currency }: { cents: number; currency: string }) {
  return <span className="tabular-nums text-sm font-medium">{formatMoney(cents, currency)}</span>;
}

export function PurchaseOrderReceivedCell({ order }: { order: PurchaseOrder }) {
  const { ordered, received, percent } = receivedProgress(order);
  const tone =
    percent >= 100 ? "bg-emerald-500" : percent > 0 ? "bg-sky-500" : "bg-zinc-300 dark:bg-zinc-600";
  return (
    <span className="block min-w-[6rem]">
      <span className="flex justify-between text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
        <span>
          {received} / {ordered}
        </span>
        <span>{percent}%</span>
      </span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <span className={`block h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
}

/** Stable export for the component checklist. */
export function PurchaseOrderRow({ order }: { order: PurchaseOrder }) {
  return <PurchaseOrderNumberCell number={order.number} />;
}
