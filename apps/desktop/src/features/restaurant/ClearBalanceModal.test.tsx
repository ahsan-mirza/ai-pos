import type { OpenInvoice } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClearBalanceModal } from "./ClearBalanceModal";

const invoices: OpenInvoice[] = [
  {
    sale_id: "a",
    invoice: "INV-A",
    created_at: "2026-11-01T08:00:00Z",
    due_date: null,
    total_cents: 6720,
    amount_paid_cents: 0,
    due_balance_cents: 6720,
    days_overdue: 2,
    payment_status: "ON_ACCOUNT_UNPAID",
  },
];

describe("clear balance modal", () => {
  it("opens on the full outstanding amount with cash, card, transfer, and QR", () => {
    const html = renderToStaticMarkup(
      <ClearBalanceModal
        customerName="Walk In"
        currency="AED"
        outstandingCents={6720}
        invoices={invoices}
        onClose={() => undefined}
        onSubmit={() => undefined}
      />,
    );
    expect(html).toContain("Clear balance");
    expect(html).toContain("Full balance");
    expect(html).toContain("Partial balance");
    expect(html).toContain("67.20");
    expect(html).toContain("Cash");
    expect(html).toContain("Card");
    expect(html).toContain("Transfer");
    expect(html).toContain("QR");
    expect(html).toContain("Print settlement receipt");
    expect(html).toContain('readOnly=""');
  });
});
