import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RegisterCapabilities } from "../../../lib/capabilities";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import { PaymentMethodBadge } from "./PaymentMethodBadge";
import { SaleChannelBadge } from "./SaleChannelBadge";
import { SaleHistoryHeader } from "./SaleHistoryHeader";
import { SaleHistoryMetricCards } from "./SaleHistoryMetricCards";
import { SaleMetricCard } from "./SaleMetricCard";
import { ReceiptText } from "lucide-react";
import {
  saleHistoryChannelOptions,
  saleHistoryShowsChannel,
  saleHistorySubtitle,
} from "./saleHistoryProfile";

function caps(patch: Partial<RegisterCapabilities> = {}): RegisterCapabilities {
  return {
    profile: "restaurant",
    enabled: new Set(),
    planned: new Set(),
    foodAndBeverage: true,
    modules: {} as RegisterCapabilities["modules"],
    practice: false,
    policy: {} as RegisterCapabilities["policy"],
    available: true,
    ...patch,
  };
}

describe("Sale History presentational pieces", () => {
  it("renders header with New Sale and icon-only Refresh", () => {
    const html = renderToStaticMarkup(
      <SaleHistoryHeader subtitle="Saved prices." onRefresh={() => undefined} onNewSale={() => undefined} />,
    );
    expect(html).toContain("Sale History");
    expect(html).toContain("New Sale");
    expect(html).toContain('aria-label="Refresh"');
  });

  it("renders metric cards from canonical KPI values only", () => {
    const html = renderToStaticMarkup(
      <SaleHistoryMetricCards kpis={{ count: 12, salesCents: 45000, returns: 2, cancelled: 1, currency: "AED" }} />,
    );
    expect(html).toContain("Total Bills");
    expect(html).toContain("12");
    expect(html).toContain("Returns");
    expect(html).toContain("Cancelled");
    expect(html).not.toContain("%");
  });

  it("renders status, payment and channel badges", () => {
    expect(renderToStaticMarkup(<InvoiceStatusBadge badge="paid" />)).toContain("Completed");
    expect(renderToStaticMarkup(<InvoiceStatusBadge badge="returned" />)).toContain("Returned");
    expect(renderToStaticMarkup(<PaymentMethodBadge method="card" />)).toContain("Card");
    expect(renderToStaticMarkup(<SaleChannelBadge channel="Dine-In" />)).toContain("Dine-In");
    expect(renderToStaticMarkup(<SaleMetricCard icon={ReceiptText} tone="bg-sky-50" label="Total Bills" value="3" />)).toContain("3");
  });
});

describe("saleHistoryProfile", () => {
  it("fails closed without a verified profile snapshot", () => {
    expect(saleHistoryShowsChannel(caps({ available: false }))).toBe(false);
    expect(saleHistoryChannelOptions(caps({ available: false }))).toEqual([{ value: "", label: "All channels" }]);
  });

  it("scopes channel filters to the active food profile", () => {
    const options = saleHistoryChannelOptions(caps({ foodAndBeverage: true, profile: "cafe" }));
    expect(options.some((row) => row.value === "Dine-In")).toBe(true);
    expect(options.some((row) => row.value === "Takeaway")).toBe(true);
  });

  it("does not advertise restaurant dine-in for electronics", () => {
    const electronics = caps({
      available: true,
      foodAndBeverage: false,
      profile: "electronics_wholesale",
    });
    expect(saleHistoryShowsChannel(electronics)).toBe(false);
    expect(saleHistorySubtitle("electronics_wholesale", true)).toContain("Serial");
  });
});
