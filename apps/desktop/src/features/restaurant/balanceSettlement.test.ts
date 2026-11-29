import type { CustomerStatement, OpenInvoice, PaymentResult } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";
import {
  amountToCents,
  applySettlement,
  canClearBalance,
  centsToAmount,
  ledgerDelta,
  ledgerText,
  postedFromPayment,
  settlementCap,
  settlementCommand,
  settlementReceipt,
  type PostedSettlement,
} from "./balanceSettlement";

function invoice(id: string, number: string, due: number): OpenInvoice {
  return {
    sale_id: id,
    invoice: number,
    created_at: "2026-11-01T08:00:00Z",
    due_date: "2026-11-15T08:00:00Z",
    total_cents: due,
    amount_paid_cents: 0,
    due_balance_cents: due,
    days_overdue: 0,
    payment_status: "ON_ACCOUNT_UNPAID",
  };
}

function statement(outstanding: number, invoices: OpenInvoice[]): CustomerStatement {
  return {
    customer: {
      id: "cust-1",
      code: "C-1",
      name: "Walk In",
      phone: null,
      email: null,
      customer_type: "RETAIL",
      company_name: null,
      trn_vat_number: null,
      price_tier: "RETAIL",
      credit_limit_cents: 0,
      current_balance_cents: outstanding,
      available_credit_cents: -outstanding,
      payment_terms: "DUE_ON_RECEIPT",
      address: null,
      is_active: true,
      overdue_cents: 0,
      open_invoice_count: invoices.length,
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    },
    currency: "AED",
    entries: [],
    open_invoices: invoices,
    aging: { current: outstanding, days_1_30: 0, days_31_60: 0, days_61_90: 0, days_90_plus: 0 },
    total_invoiced_cents: outstanding,
    total_paid_cents: 0,
    generated_at: "2026-11-29T12:00:00Z",
  };
}

function posted(amount: number, allocations: PostedSettlement["allocations"], unapplied = 0): PostedSettlement {
  return {
    entry_id: "settle-0001",
    amount_cents: amount,
    balance_after_cents: -amount,
    outstanding_cents: 6720 - amount,
    allocations,
    unapplied_cents: unapplied,
    method: "cash",
    reference: "RCPT-1",
    note: "counter",
    occurred_at: "2026-11-29T15:00:00Z",
    duplicate: false,
  };
}

describe("balance settlement", () => {
  it("lets staff clear a balance when the credit module is off", () => {
    expect(canClearBalance(6720)).toBe(true);
    expect(canClearBalance(0)).toBe(false);
  });

  it("fills the full balance and accepts a partial amount up to the outstanding", () => {
    expect(centsToAmount(6720)).toBe("67.20");
    expect(amountToCents("67.20")).toBe(6720);
    expect(amountToCents("20")).toBe(2000);
    expect(amountToCents("0")).toBeNull();
    const invoices = [invoice("a", "INV-A", 4000), invoice("b", "INV-B", 2720)];
    expect(settlementCap(6720, invoices, [])).toBe(6720);
    expect(settlementCap(6720, invoices, ["b"])).toBe(2720);
  });

  it("applies a full clearing across open invoices and ignores a repeat", () => {
    const invoices = [invoice("a", "INV-A", 3000), invoice("b", "INV-B", 3720)];
    const full = posted(6720, [
      { invoice_uuid: "a", invoice_number: "INV-A", applied_cents: 3000, remaining_cents: 0, payment_status: "PAID" },
      { invoice_uuid: "b", invoice_number: "INV-B", applied_cents: 3720, remaining_cents: 0, payment_status: "PAID" },
    ]);
    const next = applySettlement(statement(6720, invoices), full);
    expect(next.customer.current_balance_cents).toBe(0);
    expect(next.open_invoices).toHaveLength(0);
    expect(next.total_paid_cents).toBe(6720);
    expect(next.entries).toHaveLength(1);
    const entry = next.entries[0];
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(ledgerDelta(entry)).toEqual({ debit: null, credit: 6720 });
    expect(ledgerText(entry)).toContain("Payment");
    expect(applySettlement(next, full)).toBe(next);
  });

  it("applies a partial clearing to the chosen invoice and leaves the rest due", () => {
    const invoices = [invoice("a", "INV-A", 4000), invoice("b", "INV-B", 2720)];
    const partial = posted(2000, [
      { invoice_uuid: "a", invoice_number: "INV-A", applied_cents: 2000, remaining_cents: 2000, payment_status: "PARTIAL" },
    ]);
    const next = applySettlement(statement(6720, invoices), partial);
    expect(next.customer.current_balance_cents).toBe(4720);
    expect(next.open_invoices.map((row) => [row.invoice, row.due_balance_cents, row.payment_status])).toEqual([
      ["INV-A", 2000, "PARTIAL"],
      ["INV-B", 2720, "ON_ACCOUNT_UNPAID"],
    ]);
    expect(next.total_paid_cents).toBe(2000);
  });

  it("keeps the receipt flag out of the ledger command", () => {
    const command = settlementCommand(
      "cust-1",
      "settle-0001",
      "2026-11-29T15:00:00Z",
      {
        mode: "partial",
        amountCents: 2000,
        method: "qr",
        reference: "QR-9",
        note: "counter",
        invoiceIds: ["b"],
        printReceipt: false,
      },
    );
    expect(command).toEqual({
      entry_id: "settle-0001",
      customer_id: "cust-1",
      amount_cents: 2000,
      method: "qr",
      reference: "QR-9",
      note: "counter",
      invoice_ids: ["b"],
      occurred_at: "2026-11-29T15:00:00Z",
    });
    expect("printReceipt" in command).toBe(false);
    const slip = settlementReceipt({
      storeName: "Axiz",
      cashier: "Asha",
      customer: "Walk In",
      currency: "AED",
      amountCents: 2000,
      method: "qr",
      reference: "QR-9",
      occurredAt: "2026-11-29T15:00:00Z",
      invoiceNumbers: ["INV-B"],
    });
    expect(slip.title).toBe("Payment receipt");
    expect(slip.totalCents).toBe(2000);
    expect(slip.tenders[0]?.label).toBe("QR");
  });

  it("maps an API payment onto the statement settlement", () => {
    const current = statement(6720, [invoice("a", "INV-A", 6720)]);
    const payment: PaymentResult = {
      entry: {
        id: "pay-1",
        entry_type: "PAYMENT",
        amount_cents: -5000,
        balance_after_cents: 1720,
        sale_id: "a",
        invoice: "INV-A",
        due_date: null,
        method: "cash",
        reference: "",
        note: "",
        created_at: "2026-11-29T15:04:00Z",
      },
      allocations: [{ sale_id: "a", invoice: "INV-A", applied_cents: 5000, remaining_cents: 1720 }],
      unapplied_cents: 0,
      customer: { ...current.customer, current_balance_cents: 1720 },
    };
    const next = applySettlement(current, postedFromPayment(payment));
    expect(next.customer.current_balance_cents).toBe(1720);
    expect(next.open_invoices[0]?.due_balance_cents).toBe(1720);
    expect(next.open_invoices[0]?.payment_status).toBe("PARTIAL");
  });
});
