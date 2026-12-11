import { formatMoney } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import type { VoidWasteRecord } from "./voidWasteRecords";
import { VoidStatusBadge } from "./VoidStatusBadge";
import { WasteStatusBadge } from "./WasteStatusBadge";
import { VoidWasteReasonBadge } from "./VoidWasteReasonBadge";

export function VoidWasteWhenCell({ record }: { record: VoidWasteRecord }) {
  return <span className="whitespace-nowrap text-sm">{record.at ? formatDateTime(record.at) : "—"}</span>;
}

export function VoidWasteTypeCell({ record }: { record: VoidWasteRecord }) {
  return record.kind === "void" ? <VoidStatusBadge /> : <WasteStatusBadge />;
}

export function VoidWasteReferenceCell({ record }: { record: VoidWasteRecord }) {
  return <span className="font-semibold text-zinc-900 dark:text-zinc-50">{record.reference}</span>;
}

export function VoidWasteTitleCell({ record }: { record: VoidWasteRecord }) {
  return <span className="truncate">{record.title}</span>;
}

export function VoidWasteReasonCell({ record }: { record: VoidWasteRecord }) {
  return <VoidWasteReasonBadge reason={record.reason} />;
}

export function VoidWasteQtyCell({ record }: { record: VoidWasteRecord }) {
  if (record.quantity == null) return <span className="text-zinc-400">—</span>;
  return <span className="tabular-nums">{record.quantity}</span>;
}

export function VoidWasteValueCell({ record, currency }: { record: VoidWasteRecord; currency: string }) {
  if (record.valueCents == null) return <span className="text-zinc-400">—</span>;
  return <span className="tabular-nums">{formatMoney(record.valueCents, currency)}</span>;
}

export function VoidWasteActorCell({ record }: { record: VoidWasteRecord }) {
  return <span className="truncate">{record.actor}</span>;
}
