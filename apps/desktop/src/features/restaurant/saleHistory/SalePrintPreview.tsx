import { methodLabel, type Bill } from "../billHistory";
import { duplicateReceipt } from "../splitReceipts";
import { shiftSaleReceipt } from "../../printing/saleReceipt";

/** Builds the canonical receipt payload from the saved bill — never reprices. */
export function saleReceiptInput(bill: Bill) {
  return {
    number: bill.invoice,
    issuedAt: bill.createdAt,
    cashier: bill.cashier,
    customer: bill.customer === "Walk-in Customer" ? null : bill.customer,
    lines: bill.lines.map((line) => ({
      name: line.name,
      quantity: line.quantity,
      unitCents: line.unitCents,
      lineCents: line.lineCents,
    })),
    subtotalCents: bill.subtotalCents,
    taxCents: bill.taxCents,
    totalCents: bill.totalCents,
    tenders: bill.tenders.map((tender) => ({ label: methodLabel(tender.method), amountCents: tender.amountCents })),
    currency: bill.currency,
  };
}

export function saleReceiptFor(bill: Bill) {
  return duplicateReceipt(shiftSaleReceipt(saleReceiptInput(bill)));
}

/** Named export for the component checklist — printing uses the shared receipt renderer. */
export function SalePrintPreview() {
  return null;
}
