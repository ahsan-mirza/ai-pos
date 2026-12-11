import type { MovementRow } from "../inventory/api";
import type { CancellationRow, CancellationReport } from "./voidWasteApi";
import { isWasteMovement, wasteReasonLabel } from "./voidWasteApi";
import type { VoidWasteTab } from "./voidWasteMetrics";

export type VoidWasteKind = "void" | "waste";

export interface VoidWasteRecord {
  id: string;
  kind: VoidWasteKind;
  at: string;
  reference: string;
  title: string;
  reason: string;
  quantity: number | null;
  valueCents: number | null;
  actor: string;
  note: string;
  full?: boolean;
  orderType?: string;
  voidRow?: CancellationRow;
  movement?: MovementRow;
}

export function recordsFromVoids(report: CancellationReport | null): VoidWasteRecord[] {
  return (report?.rows ?? []).map((row) => ({
    id: `void-${row.order_id}`,
    kind: "void" as const,
    at: row.cancelled_at || row.created_at || "",
    reference: row.number,
    title: row.full ? `Voided order #${row.number}` : `Partial void #${row.number}`,
    reason: row.reason_label,
    quantity: null,
    valueCents: row.cancelled_value_cents,
    actor: row.employee_name ?? row.initiator,
    note: row.note ?? "",
    full: row.full,
    orderType: row.order_type,
    voidRow: row,
  }));
}

export function recordsFromWaste(movements: readonly MovementRow[]): VoidWasteRecord[] {
  return movements.filter(isWasteMovement).map((row) => ({
    id: `waste-${row.id}`,
    kind: "waste" as const,
    at: row.created_at,
    reference: row.reference_id || row.id.slice(0, 8).toUpperCase(),
    title: row.product_name,
    reason: wasteReasonLabel(row.reason_code ?? ""),
    quantity: Math.abs(row.quantity),
    valueCents: null,
    actor: row.user_name ?? "—",
    note: row.note ?? "",
    movement: row,
  }));
}

export function mergeRecords(voids: VoidWasteRecord[], waste: VoidWasteRecord[]): VoidWasteRecord[] {
  return [...voids, ...waste].sort((a, b) => {
    const left = a.at ? new Date(a.at).getTime() : 0;
    const right = b.at ? new Date(b.at).getTime() : 0;
    return right - left;
  });
}

export function filterRecords(
  rows: readonly VoidWasteRecord[],
  options: { tab: VoidWasteTab; query: string; reason: string },
): VoidWasteRecord[] {
  const needle = options.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (options.tab === "voids" && row.kind !== "void") return false;
    if (options.tab === "waste" && row.kind !== "waste") return false;
    if (options.reason && !row.reason.toLowerCase().includes(options.reason.toLowerCase())) return false;
    if (!needle) return true;
    return [row.reference, row.title, row.reason, row.actor, row.note].join(" ").toLowerCase().includes(needle);
  });
}
