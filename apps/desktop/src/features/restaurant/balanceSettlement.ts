import type { ReceiptDoc } from "@ai-pos/receipt";
import type { CustomerStatement, LedgerEntry, OpenInvoice, PaymentResult } from "@ai-pos/shared-types";

export type SettlementMethod = "cash" | "card" | "transfer" | "qr";

export interface SettlementAllocation {
  invoice_uuid: string;
  invoice_number: string;
  applied_cents: number;
  remaining_cents: number;
  payment_status: string;
}

/** What the register stored. Printing is intentionally absent so a skipped receipt cannot undo the payment. */
export interface PostedSettlement {
  entry_id: string;
  amount_cents: number;
  balance_after_cents: number;
  outstanding_cents: number;
  allocations: SettlementAllocation[];
  unapplied_cents: number;
  method: string;
  reference: string;
  note: string;
  occurred_at: string;
  duplicate: boolean;
}

export interface SettlementDraft {
  mode: "full" | "partial";
  amountCents: number;
  method: SettlementMethod;
  reference: string;
  note: string;
  invoiceIds: string[];
  printReceipt: boolean;
}

export interface SettlementCommand {
  entry_id: string;
  customer_id: string;
  amount_cents: number;
  method: SettlementMethod;
  reference: string;
  note: string;
  invoice_ids: string[];
  occurred_at: string;
}

export function canClearBalance(outstandingCents: number): boolean {
  return outstandingCents > 0;
}

export function amountToCents(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const cents = Math.round(Number(trimmed) * 100);
  return cents >= 1 ? cents : null;
}

export function centsToAmount(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2);
}

/** Selected invoices cap a partial payment. With none selected, the cap is the whole outstanding balance. */
export function settlementCap(outstandingCents: number, invoices: readonly OpenInvoice[], selectedIds: readonly string[]): number {
  if (selectedIds.length === 0) return Math.max(0, outstandingCents);
  const wanted = new Set(selectedIds);
  const selected = invoices.filter((invoice) => wanted.has(invoice.sale_id)).reduce((sum, invoice) => sum + invoice.due_balance_cents, 0);
  return Math.min(Math.max(0, outstandingCents), selected);
}

export function settlementCommand(customerId: string, entryId: string, occurredAt: string, draft: SettlementDraft): SettlementCommand {
  return {
    entry_id: entryId,
    customer_id: customerId,
    amount_cents: draft.amountCents,
    method: draft.method,
    reference: draft.reference.trim(),
    note: draft.note.trim(),
    invoice_ids: draft.mode === "partial" ? draft.invoiceIds : [],
    occurred_at: occurredAt,
  };
}

export function invoiceDueLabel(invoice: Pick<OpenInvoice, "days_overdue" | "payment_status">): string {
  if (invoice.days_overdue > 0) return `${invoice.days_overdue}d overdue`;
  if (invoice.payment_status === "PARTIAL") return "Partial";
  return "Due";
}

export function ledgerText(entry: Pick<LedgerEntry, "entry_type" | "invoice" | "reference" | "note" | "method">): string {
  const kind = entry.entry_type === "PAYMENT" ? "Payment" : entry.entry_type === "ADJUSTMENT" ? "Adjustment" : "Invoice";
  const method = entry.method ? entry.method.toUpperCase() : "";
  return [kind, entry.invoice, entry.reference, method].filter((part) => part && part.length > 0).join(" · ");
}

export function ledgerDelta(entry: Pick<LedgerEntry, "entry_type" | "amount_cents">): { debit: number | null; credit: number | null } {
  if (entry.amount_cents < 0 || entry.entry_type === "PAYMENT") {
    return { debit: null, credit: Math.abs(entry.amount_cents) };
  }
  return { debit: entry.amount_cents, credit: null };
}

/** Applies one settlement onto the statement the cashier is looking at. A repeated entry is ignored. */
export function applySettlement(statement: CustomerStatement, posted: PostedSettlement): CustomerStatement {
  const marker = `[${posted.entry_id}]`;
  if (statement.entries.some((entry) => entry.id === posted.entry_id || entry.note.includes(marker) || entry.reference === posted.entry_id)) {
    return statement;
  }
  const applied = new Map(posted.allocations.map((row) => [row.invoice_uuid, row]));
  const openInvoices = statement.open_invoices.flatMap((invoice) => {
    const row = applied.get(invoice.sale_id);
    if (!row) return [invoice];
    if (row.remaining_cents <= 0) return [];
    return [
      {
        ...invoice,
        amount_paid_cents: invoice.amount_paid_cents + row.applied_cents,
        due_balance_cents: row.remaining_cents,
        payment_status: row.payment_status,
      },
    ];
  });
  const nextBalance = statement.customer.current_balance_cents - posted.amount_cents;
  const entry: LedgerEntry = {
    id: posted.entry_id,
    entry_type: "PAYMENT",
    amount_cents: -posted.amount_cents,
    balance_after_cents: nextBalance,
    sale_id: posted.allocations[0]?.invoice_uuid ?? null,
    invoice: posted.allocations.map((row) => row.invoice_number).filter(Boolean).join(", ") || null,
    due_date: null,
    method: posted.method,
    reference: posted.reference,
    note: posted.note,
    created_at: posted.occurred_at,
  };
  return {
    ...statement,
    customer: {
      ...statement.customer,
      current_balance_cents: nextBalance,
      available_credit_cents: statement.customer.credit_limit_cents - nextBalance,
      open_invoice_count: openInvoices.length,
    },
    entries: [...statement.entries, entry],
    open_invoices: openInvoices,
    total_paid_cents: statement.total_paid_cents + (posted.amount_cents - posted.unapplied_cents),
  };
}

/** The browser preview has no register database, so the same settlement is the customer payment API. */
export function postedFromPayment(result: PaymentResult): PostedSettlement {
  return {
    entry_id: result.entry.id,
    amount_cents: Math.abs(result.entry.amount_cents),
    balance_after_cents: result.entry.balance_after_cents,
    outstanding_cents: result.customer.current_balance_cents,
    allocations: result.allocations.map((row) => ({
      invoice_uuid: row.sale_id,
      invoice_number: row.invoice,
      applied_cents: row.applied_cents,
      remaining_cents: row.remaining_cents,
      payment_status: row.remaining_cents <= 0 ? "PAID" : "PARTIAL",
    })),
    unapplied_cents: result.unapplied_cents,
    method: result.entry.method ?? "",
    reference: result.entry.reference,
    note: result.entry.note,
    occurred_at: result.entry.created_at,
    duplicate: false,
  };
}

const METHOD_LABEL: Record<string, string> = { cash: "Cash", card: "Card", transfer: "Transfer", qr: "QR" };

export function settlementReceipt(input: {
  storeName: string;
  cashier: string;
  customer: string;
  currency: string;
  amountCents: number;
  method: string;
  reference: string;
  occurredAt: string;
  invoiceNumbers: string[];
}): ReceiptDoc {
  const numbers = input.invoiceNumbers.filter(Boolean);
  return {
    storeName: input.storeName,
    storeAddress: null,
    storePhone: null,
    legalName: null,
    legalNameAr: null,
    trn: null,
    title: "Payment receipt",
    titleAr: null,
    number: input.reference || "SETTLEMENT",
    issuedAt: new Date(input.occurredAt),
    cashier: input.cashier,
    customer: input.customer,
    reference: input.reference || null,
    lines: [
      {
        name: numbers.length > 0 ? `Settlement ${numbers.join(", ")}` : "Balance settlement",
        detail: null,
        quantity: 1,
        unitCents: input.amountCents,
        totalCents: input.amountCents,
      },
    ],
    subtotalCents: input.amountCents,
    taxCents: 0,
    totalCents: input.amountCents,
    tenders: [{ label: METHOD_LABEL[input.method] ?? input.method, amountCents: input.amountCents }],
    changeCents: null,
    currency: input.currency,
    footer: "Account settlement. This does not replace the tax invoice.",
  };
}
