import {
  isBusinessProfile,
  type PurchaseOrderStatus,
} from "@ai-pos/shared-types";
import type { PurchaseOrder } from "../api";

export type PoStatusFilter = "all" | PurchaseOrderStatus;

export interface PurchaseOrderFilters {
  status: PoStatusFilter;
}

export const EMPTY_PO_FILTERS: PurchaseOrderFilters = {
  status: "all",
};

export const PO_STATUSES: PurchaseOrderStatus[] = [
  "draft",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
];

export function purchaseOrdersApplicable(profile: string): boolean {
  return isBusinessProfile(profile);
}

export function purchaseOrdersForActiveProfile(
  rows: readonly PurchaseOrder[],
  profile: string,
  available: boolean,
): PurchaseOrder[] {
  if (!available || !purchaseOrdersApplicable(profile)) return [];
  return [...rows];
}

export function filterPurchaseOrders(
  rows: readonly PurchaseOrder[],
  query: string,
  filters: PurchaseOrderFilters,
): PurchaseOrder[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((order) => {
    if (filters.status !== "all" && order.status !== filters.status) return false;
    if (!needle) return true;
    const items = order.lines.map((line) => `${line.name} ${line.sku ?? ""}`).join(" ");
    return `${order.number} ${order.supplier_name} ${order.notes} ${items}`.toLowerCase().includes(needle);
  });
}

export function statusLabel(status: string): string {
  if (status === "partially_received") return "Partially received";
  if (status === "ordered") return "Ordered";
  return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
}

export function receivedProgress(order: PurchaseOrder): {
  ordered: number;
  received: number;
  percent: number;
} {
  const ordered = order.lines.reduce((sum, line) => sum + line.quantity_ordered, 0);
  const received = order.lines.reduce((sum, line) => sum + line.quantity_received, 0);
  const percent = ordered === 0 ? 0 : Math.min(100, Math.round((received / ordered) * 100));
  return { ordered, received, percent };
}

export function lineCount(order: PurchaseOrder): number {
  return order.lines.length;
}

export function canPlace(order: PurchaseOrder): boolean {
  return order.status === "draft";
}

export function canReceive(order: PurchaseOrder): boolean {
  return order.status === "ordered" || order.status === "partially_received";
}

export function canCancel(order: PurchaseOrder): boolean {
  if (order.status === "cancelled" || order.status === "received") return false;
  const received = order.lines.reduce((sum, line) => sum + line.quantity_received, 0);
  return received === 0;
}

export function canEditDraft(order: PurchaseOrder): boolean {
  return order.status === "draft";
}

export function purchaseOrderPageCopy(profile: string, fnb: boolean): {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  itemLabel: string;
} {
  if (profile === "pharmacy") {
    return {
      title: "Receiving",
      subtitle: "Create purchase orders and post goods receipts for medicines and supplies.",
      searchPlaceholder: "Search by PO number, supplier or item…",
      itemLabel: "Product",
    };
  }
  if (fnb || profile === "restaurant" || profile === "cafe" || profile === "quick_service") {
    return {
      title: "Purchase Orders",
      subtitle: "Order ingredients and kitchen supplies. Stock increases only when goods are received.",
      searchPlaceholder: "Search by PO number, supplier or item…",
      itemLabel: "Ingredient",
    };
  }
  if (profile === "laundry") {
    return {
      title: "Purchase Orders",
      subtitle: "Order chemicals, consumables and supported supplies from authorized vendors.",
      searchPlaceholder: "Search by PO number, supplier or item…",
      itemLabel: "Item",
    };
  }
  return {
    title: "Purchase Orders",
    subtitle: "Create and manage purchase orders. Stock moves only through goods receipt.",
    searchPlaceholder: "Search by PO number, supplier or item…",
    itemLabel: "Product",
  };
}

export function draftTotalCents(lines: { quantity: string; cost: string }[]): number {
  return lines.reduce((sum, line) => {
    const qty = Number(line.quantity);
    const cost = Math.round(Number(line.cost) * 100);
    if (!Number.isFinite(qty) || !Number.isFinite(cost) || qty < 0 || cost < 0) return sum;
    return sum + Math.round(qty) * cost;
  }, 0);
}
