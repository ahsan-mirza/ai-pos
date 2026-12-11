import { isBusinessProfile, type TransferStatus } from "@ai-pos/shared-types";
import type { StockTransfer } from "@ai-pos/shared-types";

export type TransferStatusFilter = "all" | TransferStatus;

export interface TransferFilters {
  status: TransferStatusFilter;
  sourceStoreId: string;
  destinationStoreId: string;
}

export const EMPTY_TRANSFER_FILTERS: TransferFilters = {
  status: "all",
  sourceStoreId: "",
  destinationStoreId: "",
};

export const TRANSFER_STATUSES: TransferStatus[] = ["requested", "in_transit", "received", "cancelled"];

/** One canonical Transfers domain — same `/inventory/transfers` records as Business Pro. */
export function transfersApplicable(profile: string): boolean {
  return isBusinessProfile(profile);
}

export function transfersForActiveProfile(
  rows: readonly StockTransfer[],
  profile: string,
  available: boolean,
): StockTransfer[] {
  if (!available || !transfersApplicable(profile)) return [];
  return [...rows];
}

export function filterTransfers(
  rows: readonly StockTransfer[],
  query: string,
  filters: TransferFilters,
): StockTransfer[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((transfer) => {
    if (filters.status !== "all" && transfer.status !== filters.status) return false;
    if (filters.sourceStoreId && transfer.source_store_id !== filters.sourceStoreId) return false;
    if (filters.destinationStoreId && transfer.destination_store_id !== filters.destinationStoreId) return false;
    if (!needle) return true;
    const items = transfer.lines.map((line) => `${line.name} ${line.sku}`).join(" ");
    return `${transfer.number} ${transfer.source_store_code} ${transfer.destination_store_code} ${transfer.source_store_name} ${transfer.destination_store_name} ${transfer.note} ${transfer.requested_by_name ?? ""} ${items}`
      .toLowerCase()
      .includes(needle);
  });
}

export function transferStatusLabel(status: string): string {
  if (status === "requested") return "Requested";
  if (status === "in_transit") return "In transit";
  if (status === "received") return "Received";
  if (status === "cancelled") return "Cancelled";
  return status;
}

/** Mock labels → API mapping for docs/UI copy only. */
export function transferStatusTone(status: TransferStatus): "amber" | "blue" | "green" | "zinc" {
  if (status === "requested") return "amber";
  if (status === "in_transit") return "blue";
  if (status === "received") return "green";
  return "zinc";
}

export function lineCount(transfer: StockTransfer): number {
  return transfer.lines.length;
}

export function totalQuantity(transfer: StockTransfer): number {
  return transfer.lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function canShip(transfer: StockTransfer): boolean {
  return transfer.status === "requested";
}

export function canReceive(transfer: StockTransfer): boolean {
  return transfer.status === "in_transit";
}

export function canCancel(transfer: StockTransfer): boolean {
  return transfer.status === "requested" || transfer.status === "in_transit";
}

export function transferPageCopy(profile: string, fnb: boolean): {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  itemLabel: string;
} {
  if (fnb || profile === "restaurant" || profile === "cafe" || profile === "quick_service") {
    return {
      title: "Transfers",
      subtitle: "Move ingredients and supplies between kitchen and store locations.",
      searchPlaceholder: "Search by transfer number, item or location…",
      itemLabel: "Ingredient",
    };
  }
  if (profile === "pharmacy") {
    return {
      title: "Transfers",
      subtitle: "Move stock between branches. Destination lots may need pharmacist release before sale.",
      searchPlaceholder: "Search by transfer number, item or location…",
      itemLabel: "Product",
    };
  }
  return {
    title: "Transfers",
    subtitle: "Move stock between locations, branches or stores and track transfer status.",
    searchPlaceholder: "Search by transfer number, item or location…",
    itemLabel: "Product",
  };
}

export function buildShipPayload(
  transfer: StockTransfer,
  serialByLine: Record<string, string>,
): import("@ai-pos/shared-types").TransferShip {
  const serial_lines = transfer.lines
    .filter((line) => line.is_serialized)
    .map((line) => ({
      transfer_line_id: line.id,
      serials: (serialByLine[line.id] ?? "")
        .split(/[\s,;]+/)
        .map((value) => value.trim())
        .filter(Boolean)
        .map((value) => ({
          kind: (/^\d{15}$/.test(value) ? "imei" : "serial") as "imei" | "serial",
          value,
        })),
    }))
    .filter((entry) => entry.serials.length > 0);
  return { serial_lines };
}
