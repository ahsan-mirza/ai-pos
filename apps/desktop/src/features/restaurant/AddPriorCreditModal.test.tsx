import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AddPriorCreditModal, priorCreditEffectiveAt } from "./AddPriorCreditModal";

describe("AddPriorCreditModal", () => {
  it("explains prior credit and collects amount, date, and note", () => {
    const html = renderToStaticMarkup(
      <AddPriorCreditModal
        customer={{ name: "Ahsan", company_name: null }}
        currency="AED"
        onClose={() => undefined}
        onSubmit={() => undefined}
      />,
    );
    expect(html).toContain("Add prior credit");
    expect(html).toContain("Ahsan");
    expect(html).toContain("Credit date");
    expect(html).toContain('type="date"');
    expect(html).toContain("Prior credit amount");
  });

  it("maps a local credit date to noon ISO so the ledger sorts on that day", () => {
    const iso = priorCreditEffectiveAt("2026-12-10");
    const at = new Date(iso);
    expect(at.getFullYear()).toBe(2026);
    expect(at.getMonth()).toBe(11);
    expect(at.getDate()).toBe(10);
    expect(at.getHours()).toBe(12);
  });
});
