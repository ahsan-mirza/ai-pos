import type { MovementRow } from "../inventory/api";
import type { CancellationReport } from "./voidWasteApi";
import { isWasteMovement } from "./voidWasteApi";

export type VoidWasteTab = "all" | "voids" | "waste";

export interface VoidWasteKpis {
  voidedOrders: number;
  voidedValueCents: number;
  wastedItems: number;
  /** Null when the ledger does not carry a waste valuation. */
  wastedValueCents: number | null;
  /** Voided value only when waste value is unavailable; otherwise voids + waste. */
  totalLossCents: number | null;
  /** Full cancellation rate among created orders; null when no denominator. */
  voidRatePct: number | null;
  currency: string;
}

export function buildVoidWasteKpis(
  report: CancellationReport | null,
  movements: readonly MovementRow[],
  currency: string,
): VoidWasteKpis {
  const waste = movements.filter(isWasteMovement);
  const voidedOrders = (report?.fully_cancelled ?? 0) + (report?.partially_cancelled ?? 0);
  const voidedValueCents = report?.cancelled_value_cents ?? 0;
  const wastedItems = waste.length;
  const wastedValueCents: number | null = null;
  const totalLossCents = wastedValueCents == null ? (report ? voidedValueCents : null) : voidedValueCents + wastedValueCents;
  const voidRatePct =
    report && report.created_orders > 0
      ? Math.round(report.full_cancellation_rate * 1000) / 10
      : null;
  return {
    voidedOrders,
    voidedValueCents,
    wastedItems,
    wastedValueCents,
    totalLossCents,
    voidRatePct,
    currency,
  };
}

export function formatDateRange(from: string, to: string): string {
  const fmt = (iso: string) => {
    if (!iso) return "";
    const date = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  };
  if (from && to) return `${fmt(from)} – ${fmt(to)}`;
  if (from) return `From ${fmt(from)}`;
  if (to) return `Until ${fmt(to)}`;
  return "All dates";
}
