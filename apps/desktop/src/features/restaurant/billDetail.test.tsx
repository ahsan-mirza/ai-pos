import { formatMoney } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { billFromServer, type ServerSale } from "./billHistory";
import { BillDetail } from "./BillDetail";

const sale: ServerSale = {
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
  customer_id: "customer-1",
  customer_name: "Walk-in",
  payment_status: "PAID",
  amount_paid_cents: 4000,
  due_balance_cents: 0,
  tenders: [
    { method: "cash", amount_cents: 4000 },
    { method: "on_account", amount_cents: 1775 },
  ],
  created_at: "2026-11-28T15:56:30Z",
};

describe("bill detail", () => {
  it("shows the saved invoice, lines, and actions", () => {
    const bill = billFromServer(sale, "cashier-1", "Amina");
    const html = renderToStaticMarkup(
      <BillDetail
        bill={bill}
        canReturn
        canCustomer
        onPrint={() => undefined}
        onReprint={() => undefined}
        onEmail={() => undefined}
        onShare={() => undefined}
        onReturn={() => undefined}
        onCancel={() => undefined}
        onCustomer={() => undefined}
      />,
    );
    expect(html).toContain("BAYRUT-S-000001");
    expect(html).toContain("Regular Portion - Oat milk");
    expect(html).toContain(formatMoney(3000, "AED"));
    expect(html).toContain("VAT (5%)");
    expect(html).toContain("Print Bill");
    expect(html).toContain("Refund");
    expect(html).toContain("More Actions");
    expect(html).toContain("Completed");
    expect(html).not.toContain("1500");
  });
});
