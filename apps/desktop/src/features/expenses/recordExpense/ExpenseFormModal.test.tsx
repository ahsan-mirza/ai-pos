import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/retailClient", () => ({
  retailCall: vi.fn(() => Promise.resolve([])),
  RetailRequestError: class RetailRequestError extends Error {
    offline = false;
    code = "";
  },
}));

vi.mock("../../../lib/tauri", () => ({
  inTauri: () => false,
  saveLocalExpense: vi.fn(),
}));

vi.mock("../../checkout/currency", () => ({
  businessCurrency: () => "AED",
  businessTax: () => ({ enforced: true, prices_include_vat: true, standard_rate_bps: 500 }),
}));

import { ExpenseFormModal } from "./ExpenseFormModal";
import { ExpenseModalHeader } from "./ExpenseModalHeader";
import { ExpensePaymentMethodSelector } from "./ExpensePaymentMethodSelector";

describe("ExpenseFormModal redesign", () => {
  it("renders the redesigned header copy and sticky footer actions", () => {
    const header = renderToStaticMarkup(
      createElement(ExpenseModalHeader, {
        titleId: "t",
        subtitleId: "s",
        onClose: () => undefined,
      }),
    );
    expect(header).toContain("Record an Expense");
    expect(header).toContain("Keep the tax invoice");

    const html = renderToStaticMarkup(
      createElement(ExpenseFormModal, {
        storeId: "store-1",
        currency: "AED",
        pettyCents: 2500,
        canAddSupplier: true,
        offline: false,
        onClose: () => undefined,
        onSaved: () => undefined,
      }),
    );
    expect(html).toContain("Expense Details");
    expect(html).toContain("Amount &amp; Tax");
    expect(html).toContain("Payment Method");
    expect(html).toContain("Reference &amp; Attachment");
    expect(html).toContain("Record Expense");
    expect(html).toContain("data-expense-modal=\"shell\"");
  });

  it("shows the live petty-cash balance on the payment selector", () => {
    const html = renderToStaticMarkup(
      createElement(ExpensePaymentMethodSelector, {
        currency: "AED",
        pettyCents: 2500,
        value: "BANK",
        onChange: () => undefined,
      }),
    );
    expect(html).toContain("Petty Cash");
    expect(html).toContain("25.00");
    expect(html).toContain('aria-pressed="true"');
  });
});
