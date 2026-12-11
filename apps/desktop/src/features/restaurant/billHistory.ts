import { paymentLabels } from "../returns/returnMath";
import type { ShiftReturnRow, ShiftSaleRow } from "../../lib/tauri";

/** A completed bill as it was saved. Amounts are copied, never repriced. */
export interface BillLine {
  name: string;
  detail: string | null;
  quantity: number;
  unitCents: number;
  taxCents: number;
  lineCents: number;
}

export interface BillTender {
  method: string;
  amountCents: number;
}

export interface BillActivity {
  at: string;
  label: string;
}

export type BillBadge = "paid" | "partial" | "unpaid" | "returned" | "cancelled";

export interface Bill {
  id: string;
  invoice: string;
  createdAt: string;
  customer: string;
  customerId: string | null;
  cashier: string;
  badge: BillBadge;
  saleStatus: string;
  paymentMethod: string;
  channel: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  onAccountCents: number;
  dueCents: number;
  currency: string;
  lines: BillLine[];
  tenders: BillTender[];
  source: "server" | "register";
  sync: "synced" | "pending";
  activity: BillActivity[];
}

export interface ServerSale {
  id: string;
  cashier_id: string;
  status: string;
  currency: string;
  payment_method: string;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  client_sale_id: string;
  invoice_number: string | null;
  items: {
    description: string | null;
    quantity: number;
    unit_price_cents: number;
    tax_cents: number;
    line_total_cents: number;
  }[];
  sale_type?: string;
  customer_id?: string | null;
  customer_name?: string | null;
  payment_status?: string;
  amount_paid_cents?: number;
  due_balance_cents?: number;
  tenders?: { method: string; amount_cents: number }[];
  created_at: string;
  discount_cents?: number;
  sync_status?: string;
}

export interface BillFilters {
  query: string;
  from: string;
  to: string;
  status: string;
  payment: string;
  channel: string;
  dueOnly: boolean;
  sync: string;
}

export const EMPTY_FILTERS: BillFilters = {
  query: "",
  from: "",
  to: "",
  status: "",
  payment: "",
  channel: "",
  dueOnly: false,
  sync: "",
};

const BADGE_LABEL: Record<BillBadge, string> = {
  paid: "Completed",
  partial: "Partially Paid",
  unpaid: "Unpaid",
  returned: "Returned",
  cancelled: "Cancelled",
};

export function badgeLabel(badge: BillBadge): string {
  return BADGE_LABEL[badge];
}

export function methodLabel(method: string): string {
  return paymentLabels[method as keyof typeof paymentLabels] ?? method.replaceAll("_", " ");
}

/** Human label from the sale's saved channel / sale type — never invents a restaurant channel for retail-only tenants. */
export function channelLabel(saleType: string | undefined): string {
  switch ((saleType ?? "").trim().toUpperCase()) {
    case "WHOLESALE":
      return "Wholesale";
    case "RETAIL":
      return "Retail";
    case "DINE_IN":
    case "DINE-IN":
      return "Dine-In";
    case "TAKEAWAY":
      return "Takeaway";
    case "DELIVERY":
      return "Delivery";
    case "LAUNDRY":
      return "Laundry";
    case "":
      return "Sales";
    default:
      return saleType!.trim();
  }
}

/** Status shown on the bill. Sale state wins over the payment flag. */
export function displayStatus(saleStatus: string, paymentStatus: string): BillBadge {
  if (saleStatus === "voided") return "cancelled";
  if (
    saleStatus === "refunded" ||
    saleStatus === "partially_refunded" ||
    saleStatus === "returned" ||
    saleStatus === "partially_returned"
  ) {
    return "returned";
  }
  if (paymentStatus === "PARTIAL") return "partial";
  if (paymentStatus === "ON_ACCOUNT_UNPAID") return "unpaid";
  return "paid";
}

/** VAT caption from the tax that was stored on the bill. */
export function savedVatLabel(subtotalCents: number, taxCents: number): string {
  if (taxCents <= 0 || subtotalCents <= 0) return "VAT";
  const bps = Math.round((taxCents * 10000) / subtotalCents);
  const nearest = Math.round(bps / 100) * 100;
  if (Math.abs(bps - nearest) > 5 || nearest <= 0 || nearest > 3000) return "VAT";
  return `VAT (${nearest / 100}%)`;
}

export function invoiceOf(sale: Pick<ServerSale, "invoice_number" | "client_sale_id">): string {
  const number = sale.invoice_number?.trim();
  if (number) return number;
  return sale.client_sale_id.slice(0, 8).toUpperCase();
}

function cashierLabel(cashierId: string, signedInId: string, signedInName: string): string {
  return cashierId === signedInId && signedInName.trim() ? signedInName.trim() : "Saved cashier";
}

export function billFromServer(sale: ServerSale, signedInId: string, signedInName: string): Bill {
  const tenders = (sale.tenders ?? []).map((tender) => ({ method: tender.method, amountCents: tender.amount_cents }));
  const onAccountCents = tenders.filter((tender) => tender.method === "on_account").reduce((sum, tender) => sum + tender.amountCents, 0);
  const paidCents = sale.amount_paid_cents ?? tenders.filter((tender) => tender.method !== "on_account").reduce((sum, tender) => sum + tender.amountCents, 0);
  const dueCents = sale.due_balance_cents ?? Math.max(0, sale.total_cents - paidCents - onAccountCents);
  const invoice = invoiceOf(sale);
  return {
    id: sale.id,
    invoice,
    createdAt: sale.created_at,
    customer: sale.customer_name?.trim() || "Walk-in Customer",
    customerId: sale.customer_id ?? null,
    cashier: cashierLabel(sale.cashier_id, signedInId, signedInName),
    badge: displayStatus(sale.status, sale.payment_status ?? "PAID"),
    saleStatus: sale.status,
    paymentMethod: sale.payment_method,
    channel: channelLabel(sale.sale_type),
    subtotalCents: sale.subtotal_cents,
    discountCents: sale.discount_cents ?? 0,
    taxCents: sale.tax_cents,
    totalCents: sale.total_cents,
    paidCents,
    onAccountCents,
    dueCents,
    currency: sale.currency,
    lines: sale.items.map((item) => ({
      name: item.description?.trim() || "Item",
      detail: null,
      quantity: item.quantity,
      unitCents: item.unit_price_cents,
      taxCents: item.tax_cents,
      lineCents: item.line_total_cents,
    })),
    tenders,
    source: sale.sync_status === "pending" ? "register" : "server",
    sync: sale.sync_status === "pending" ? "pending" : "synced",
    activity: [{ at: sale.created_at, label: `Invoice ${invoice} saved` }],
  };
}

export function billFromShift(sale: ShiftSaleRow, cashier: string, currency: string, returns: readonly ShiftReturnRow[] = []): Bill {
  const tenders = sale.tenders.map((tender) => ({ method: tender.method, amountCents: tender.amount_cents }));
  const onAccountCents = tenders.filter((tender) => tender.method === "on_account").reduce((sum, tender) => sum + tender.amountCents, 0);
  const paidCents = tenders.filter((tender) => tender.method !== "on_account").reduce((sum, tender) => sum + tender.amountCents, 0);
  const badge = displayStatus(sale.status, onAccountCents > 0 && paidCents === 0 ? "ON_ACCOUNT_UNPAID" : paidCents < sale.total_cents ? "PARTIAL" : "PAID");
  const related = returns.filter((row) => row.original_sale_id === sale.id || row.original_invoice === sale.invoice_number);
  return {
    id: sale.id,
    invoice: sale.invoice_number,
    createdAt: sale.sold_at,
    customer: sale.customer_name?.trim() || "Walk-in Customer",
    customerId: null,
    cashier: cashier.trim() || "Saved cashier",
    badge,
    saleStatus: sale.status,
    paymentMethod: sale.tenders[0]?.method || sale.payment || "cash",
    channel: "Sales",
    subtotalCents: sale.gross_cents,
    discountCents: sale.discount_cents,
    taxCents: sale.tax_cents,
    totalCents: sale.total_cents,
    paidCents,
    onAccountCents,
    dueCents: Math.max(0, sale.total_cents - paidCents - onAccountCents),
    currency,
    lines: sale.lines.map((line) => ({
      name: line.name,
      detail: line.sku ? line.sku : null,
      quantity: line.quantity,
      unitCents: line.unit_price_cents,
      taxCents: line.tax_cents,
      lineCents: line.line_total_cents,
    })),
    tenders,
    source: "register",
    sync: sale.sync_status === "pending" ? "pending" : "synced",
    activity: [
      { at: sale.sold_at, label: `Invoice ${sale.invoice_number} saved on this register` },
      ...related.map((row) => ({
        at: row.processed_at,
        label: `${row.credit_note_number} · return ${row.sync_status === "pending" ? "waiting to sync" : "synced"}`,
      })),
    ],
  };
}

/** Server rows stay as billed. A register copy is added only when that invoice is not on the server yet. */
export function mergeBills(server: readonly Bill[], local: readonly Bill[]): Bill[] {
  const seen = new Set(server.map((bill) => bill.invoice.toLowerCase()));
  return [...server, ...local.filter((bill) => !seen.has(bill.invoice.toLowerCase()))].sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  );
}

function dayKey(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return "";
  const month = String(when.getMonth() + 1).padStart(2, "0");
  const day = String(when.getDate()).padStart(2, "0");
  return `${when.getFullYear()}-${month}-${day}`;
}

export function billMatches(bill: Bill, filters: BillFilters): boolean {
  const day = dayKey(bill.createdAt);
  if (filters.from && day && day < filters.from) return false;
  if (filters.to && day && day > filters.to) return false;
  if (filters.status && bill.badge !== filters.status) return false;
  if (filters.payment && bill.paymentMethod !== filters.payment && !bill.tenders.some((tender) => tender.method === filters.payment)) {
    return false;
  }
  if (filters.channel && bill.channel !== filters.channel) return false;
  if (filters.dueOnly && bill.dueCents <= 0) return false;
  if (filters.sync === "pending" && bill.sync !== "pending") return false;
  if (filters.sync === "synced" && bill.sync !== "synced") return false;
  const needle = filters.query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [bill.invoice, bill.customer, bill.cashier, ...bill.lines.map((line) => `${line.name} ${line.detail ?? ""}`)]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

export interface BillKpis {
  count: number;
  salesCents: number;
  returns: number;
  cancelled: number;
  currency: string;
}

/** Counts follow the date window. Search and status filters do not change the cards. */
export function billKpis(bills: readonly Bill[], filters: BillFilters, currency: string): BillKpis {
  const dated = bills.filter((bill) => billMatches(bill, { ...filters, query: "", status: "", payment: "", channel: "", dueOnly: false, sync: "" }));
  return {
    count: dated.length,
    salesCents: dated.filter((bill) => bill.badge !== "cancelled").reduce((sum, bill) => sum + bill.totalCents, 0),
    returns: dated.filter((bill) => bill.badge === "returned").length,
    cancelled: dated.filter((bill) => bill.badge === "cancelled").length,
    currency: dated.find((bill) => bill.currency)?.currency || currency,
  };
}

export function monthStartIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}-01`;
}

export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function canReverse(bill: Bill): boolean {
  return bill.saleStatus !== "voided" && bill.saleStatus !== "refunded" && bill.saleStatus !== "returned";
}
