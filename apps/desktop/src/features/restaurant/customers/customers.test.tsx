import type { Customer } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { customerDirectoryStats } from "../customerDirectory";
import { CustomerBalanceBadge } from "./CustomerBalanceBadge";
import { CustomerFinancialSummary } from "./CustomerFinancialSummary";
import { CustomerMetricCards } from "./CustomerMetricCards";
import { CustomersPageHeader } from "./CustomersPageHeader";
import { CustomerStatementPreview } from "./CustomerStatementPreview";
import { CustomerTypeBadge } from "./CustomerTypeBadge";
import { customerTableFilters } from "./CustomerFilterDrawer";
import type { CustomerStatement } from "@ai-pos/shared-types";

const retail = {
  id: "c1",
  code: "RET-1",
  name: "Nora Pickup",
  company_name: null,
  phone: "050",
  customer_type: "RETAIL",
  price_tier: "RETAIL",
  payment_terms: "DUE_ON_RECEIPT",
  credit_limit_cents: 0,
  current_balance_cents: 130,
  available_credit_cents: 0,
  overdue_cents: 0,
  open_invoice_count: 1,
  is_active: true,
} as Customer;

const wholesale = {
  ...retail,
  id: "c2",
  code: "WH-1",
  name: "Ahsan",
  company_name: "Ahsan",
  customer_type: "WHOLESALE",
  price_tier: "TIER_1",
  payment_terms: "NET_30",
  credit_limit_cents: 10_000,
  current_balance_cents: 420,
  available_credit_cents: -420,
  overdue_cents: 420,
  open_invoice_count: 1,
} as Customer;

describe("customer metrics and filters", () => {
  it("builds directory stats and filter descriptors", () => {
    const stats = customerDirectoryStats([retail, wholesale]);
    expect(stats.overdue).toBe(420);
    expect(stats.wholesale).toBe(1);
    expect(stats.retail).toBe(1);
    const filters = customerTableFilters("all", false, () => undefined, () => undefined);
    expect(filters.map((filter) => filter.id)).toEqual(["type", "inactive"]);
  });
});

describe("customer building blocks", () => {
  it("renders header, badges and metric cards", () => {
    expect(renderToStaticMarkup(<CustomersPageHeader />)).toContain("Customers");
    expect(renderToStaticMarkup(<CustomerTypeBadge customer={retail} />)).toContain("Retail");
    expect(renderToStaticMarkup(<CustomerTypeBadge customer={wholesale} />)).toMatch(/Tier|Wholesale|1/i);
    expect(renderToStaticMarkup(<CustomerBalanceBadge customer={wholesale} currency="AED" />)).toContain("4.20");
    expect(
      renderToStaticMarkup(
        <CustomerMetricCards
          stats={{ receivable: 420, overdue: 420, overdueAccounts: 1, wholesale: 1, retail: 1, utilisation: 4 }}
          currency="AED"
        />,
      ),
    ).toContain("Receivables on account");
    expect(renderToStaticMarkup(<CustomerStatementPreview queued={2} skipped={1} />)).toContain("2 statements queued");
    const statement = {
      customer: wholesale,
      currency: "AED",
      entries: [],
      open_invoices: [],
      aging: { current: 0, days_1_30: 0, days_31_60: 0, days_61_90: 0, days_90_plus: 0 },
      total_invoiced_cents: 6720,
      total_paid_cents: 6300,
      generated_at: "2026-12-11T00:00:00Z",
    } as CustomerStatement;
    expect(renderToStaticMarkup(<CustomerFinancialSummary statement={statement} currency="AED" />)).toContain("Purchased");
    expect(renderToStaticMarkup(<CustomerFinancialSummary statement={statement} currency="AED" />)).toContain("Outstanding");
  });
});
