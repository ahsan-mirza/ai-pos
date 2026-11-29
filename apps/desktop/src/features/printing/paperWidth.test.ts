import { describe, expect, it } from "vitest";
import { paperDots, receiptPlainText, textColumns, type ReceiptDoc } from "@ai-pos/receipt";

function slip(): ReceiptDoc {
  return {
    storeName: "Axiz",
    storeAddress: null,
    storePhone: null,
    legalName: null,
    legalNameAr: null,
    trn: null,
    title: "Sale",
    titleAr: null,
    number: "1",
    issuedAt: new Date("2026-11-29T12:00:00Z"),
    cashier: "A",
    customer: null,
    reference: null,
    lines: [{ name: "Item", detail: null, quantity: 1, unitCents: 1000, totalCents: 1000 }],
    subtotalCents: 1000,
    taxCents: 0,
    totalCents: 1000,
    tenders: [{ label: "Cash", amountCents: 1000 }],
    changeCents: null,
    currency: "AED",
    footer: "",
  };
}

describe("receipt paper width", () => {
  it("uses 384 dots and 32 columns for 58 mm, and 576 dots and 48 columns for 80 mm", () => {
    expect(paperDots(384)).toBe(384);
    expect(paperDots(576)).toBe(576);
    expect(paperDots(400)).toBe(576);
    expect(textColumns(384)).toBe(32);
    expect(textColumns(576)).toBe(48);
    const row = (columns: 32 | 48) =>
      receiptPlainText(slip(), columns)
        .split("\r\n")
        .find((line) => line.includes("×"));
    expect(row(32)).toHaveLength(32);
    expect(row(48)).toHaveLength(48);
    expect(row(48)?.trimEnd().endsWith("10.00")).toBe(true);
  });
});
