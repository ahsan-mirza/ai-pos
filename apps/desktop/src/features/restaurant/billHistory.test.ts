import { describe, expect, it } from "vitest";
import {
  billFromServer,
  billFromShift,
  billKpis,
  billMatches,
  canReverse,
  displayStatus,
  mergeBills,
  savedVatLabel,
  type BillFilters,
  type ServerSale,
} from "./billHistory";
import type { ShiftSaleRow } from "../../lib/tauri";

const filters: BillFilters = {
  query: "",
  from: "2026-11-01",
  to: "2026-11-28",
  status: "",
  payment: "",
  channel: "",
  dueOnly: false,
  sync: "",
};

function sale(patch: Partial<ServerSale> = {}): ServerSale {
  return {
    id: "sale-1",
    cashier_id: "cashier-1",
    status: "completed",
    currency: "AED",
    payment_method: "cash",
    subtotal_cents: 5500,
    tax_cents: 275,
    total_cents: 5775,
    client_sale_id: "client-1",
    invoice_number: "BAYRUT-S-000001",
    items: [
      { description: "Regular Portion - Oat milk", quantity: 2, unit_price_cents: 1500, tax_cents: 150, line_total_cents: 3000 },
      { description: "Chicken Wrap", quantity: 1, unit_price_cents: 2500, tax_cents: 125, line_total_cents: 2500 },
    ],
    sale_type: "RETAIL",
    customer_name: "Walk-in",
    payment_status: "PAID",
    amount_paid_cents: 4000,
    due_balance_cents: 0,
    tenders: [
      { method: "cash", amount_cents: 4000 },
      { method: "on_account", amount_cents: 1775 },
    ],
    created_at: "2026-11-28T15:56:30Z",
    ...patch,
  };
}

describe("bill history snapshots", () => {
  it("keeps the saved line prices and the saved tax", () => {
    const bill = billFromServer(sale(), "other", "Amina");
    expect(bill.lines[0]).toMatchObject({ name: "Regular Portion - Oat milk", unitCents: 1500, lineCents: 3000 });
    expect(bill.lines[1]?.lineCents).toBe(2500);
    expect(bill.taxCents).toBe(275);
    expect(bill.totalCents).toBe(5775);
    expect(bill.paidCents).toBe(4000);
    expect(bill.onAccountCents).toBe(1775);
    expect(bill.cashier).toBe("Saved cashier");
    expect(savedVatLabel(bill.subtotalCents, bill.taxCents)).toBe("VAT (5%)");
  });

  it("names the signed-in cashier only when the saved id matches", () => {
    expect(billFromServer(sale(), "cashier-1", "Amina").cashier).toBe("Amina");
  });

  it("does not invent a VAT rate when the saved tax does not match one", () => {
    expect(savedVatLabel(1000, 333)).toBe("VAT");
    expect(savedVatLabel(0, 0)).toBe("VAT");
  });

  it("maps returned and cancelled sales without using the payment flag", () => {
    expect(displayStatus("refunded", "PAID")).toBe("returned");
    expect(displayStatus("voided", "PAID")).toBe("cancelled");
    expect(displayStatus("completed", "ON_ACCOUNT_UNPAID")).toBe("unpaid");
    const partial = billFromServer(sale({ status: "partially_refunded" }), "cashier-1", "Amina");
    expect(canReverse(partial)).toBe(true);
    expect(canReverse(billFromServer(sale({ status: "refunded" }), "cashier-1", "Amina"))).toBe(false);
  });

  it("labels retail and wholesale channels without inventing dine-in", () => {
    expect(billFromServer(sale({ sale_type: "RETAIL" }), "cashier-1", "Amina").channel).toBe("Retail");
    expect(billFromServer(sale({ sale_type: "WHOLESALE" }), "cashier-1", "Amina").channel).toBe("Wholesale");
    expect(billFromServer(sale({ sale_type: "DINE_IN" }), "cashier-1", "Amina").channel).toBe("Dine-In");
  });

  it("filters by the saved invoice, item, date, and payment", () => {
    const bill = billFromServer(sale(), "cashier-1", "Amina");
    expect(billMatches(bill, { ...filters, query: "wrap" })).toBe(true);
    expect(billMatches(bill, { ...filters, query: "missing" })).toBe(false);
    expect(billMatches(bill, { ...filters, from: "2026-11-29" })).toBe(false);
    expect(billMatches(bill, { ...filters, payment: "card" })).toBe(false);
    expect(billMatches(bill, { ...filters, payment: "on_account" })).toBe(true);
    expect(billMatches(bill, { ...filters, status: "paid" })).toBe(true);
  });

  it("counts returns and cancelled bills inside the date window", () => {
    const paid = billFromServer(sale(), "cashier-1", "Amina");
    const returned = billFromServer(sale({ id: "sale-2", invoice_number: "B-2", status: "refunded", total_cents: 1200 }), "cashier-1", "Amina");
    const cancelled = billFromServer(sale({ id: "sale-3", invoice_number: "B-3", status: "voided", total_cents: 900, created_at: "2026-10-01T00:00:00Z" }), "cashier-1", "Amina");
    const kpis = billKpis([paid, returned, cancelled], filters, "AED");
    expect(kpis.count).toBe(2);
    expect(kpis.returns).toBe(1);
    expect(kpis.cancelled).toBe(0);
    expect(kpis.salesCents).toBe(5775 + 1200);
  });

  it("marks a bill that is still waiting to sync as saved on this register", () => {
    const bill = billFromServer(sale({ sync_status: "pending", discount_cents: 100 }), "cashier-1", "Amina");
    expect(bill.sync).toBe("pending");
    expect(bill.source).toBe("register");
    expect(bill.discountCents).toBe(100);
  });

  it("keeps a server bill and still shows an unsynced register bill", () => {
    const server = billFromServer(sale(), "cashier-1", "Amina");
    const local = billFromShift(shiftSale(), "Amina", "AED");
    const same = billFromShift({ ...shiftSale(), invoice_number: server.invoice, id: "local-copy" }, "Amina", "AED");
    const merged = mergeBills([server], [same, local]);
    expect(merged.map((bill) => bill.invoice)).toEqual([server.invoice, "R-22"]);
    expect(merged[0]?.source).toBe("server");
    expect(merged[0]?.lines[0]?.unitCents).toBe(1500);
  });
});

function shiftSale(): ShiftSaleRow {
  return {
    id: "local-1",
    invoice_number: "R-22",
    sold_at: "2026-11-27T10:00:00Z",
    customer_name: "Walk-in",
    item_count: 1,
    quantity: 1,
    returned_quantity: 0,
    gross_cents: 800,
    discount_cents: 0,
    tax_cents: 40,
    total_cents: 840,
    refunded_cents: 0,
    payment: "cash",
    status: "completed",
    sync_status: "pending",
    lines: [{ id: "line-1", name: "Tea", sku: "", quantity: 1, returned_quantity: 0, unit_price_cents: 800, discount_cents: 0, tax_cents: 40, line_total_cents: 840 }],
    tenders: [{ method: "cash", amount_cents: 840 }],
  };
}
