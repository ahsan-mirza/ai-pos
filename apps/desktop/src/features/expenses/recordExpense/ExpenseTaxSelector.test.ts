import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { ExpenseTaxSelector } from "./ExpenseTaxSelector";
import { ExpenseTaxSummary } from "./ExpenseTaxSummary";

describe("expense tax UI", () => {
  it("labels standard VAT from the live tax policy rate, not a hardcoded 5%", () => {
    const html = renderToStaticMarkup(
      createElement(ExpenseTaxSelector, {
        policy: { enforced: true, prices_include_vat: true, standard_rate_bps: 1250 },
        value: "STANDARD",
        onChange: () => undefined,
      }),
    );
    expect(html).toContain("12.5% VAT included");
    expect(html).not.toMatch(/>5% VAT included</);
  });

  it("shows unavailable when the amount is incomplete", () => {
    const html = renderToStaticMarkup(
      createElement(ExpenseTaxSummary, {
        currency: "AED",
        vatCents: null,
        recoverable: false,
        available: false,
      }),
    );
    expect(html).toContain("Unavailable");
  });
});
