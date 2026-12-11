import { describe, expect, it } from "vitest";
import {
  EMPTY_EXPENSE_FILTERS,
  filterExpenses,
  formatExpenseRange,
  liveExpenseCount,
  monthStartIso,
} from "./expenseMetrics";
import type { Expense, ExpenseList } from "@ai-pos/shared-types";

const sample: Expense = {
  id: "e1",
  number: "EXP-1",
  store_id: "s1",
  store_code: "MAIN",
  category: "RENT",
  category_id: "c1",
  category_name: "Rent",
  description: "Shop rent December",
  payee: "Landlord",
  payee_trn: null,
  supplier_id: "sup1",
  supplier_name: "Bayrut Properties",
  supplier_code: "SUP-1",
  spent_on: "2026-12-01",
  net_cents: 10000,
  tax_cents: 500,
  recoverable_tax_cents: 500,
  total_cents: 10500,
  currency: "AED",
  has_tax_invoice: true,
  has_bill: true,
  paid_from: "BANK",
  reference: "INV-9",
  status: "RECORDED",
  created_by_name: "Alex",
  void_reason: "",
};

describe("expense metrics", () => {
  it("filters by search, category, paid-from and status", () => {
    expect(filterExpenses([sample], "bayrut", EMPTY_EXPENSE_FILTERS)).toHaveLength(1);
    expect(filterExpenses([sample], "utilities", EMPTY_EXPENSE_FILTERS)).toHaveLength(0);
    expect(filterExpenses([sample], "", { ...EMPTY_EXPENSE_FILTERS, category: "RENT" })).toHaveLength(1);
    expect(filterExpenses([sample], "", { ...EMPTY_EXPENSE_FILTERS, paidFrom: "PETTY_CASH" })).toHaveLength(0);
    expect(filterExpenses([sample], "", { ...EMPTY_EXPENSE_FILTERS, status: "VOID" })).toHaveLength(0);
  });

  it("formats range labels and live counts", () => {
    expect(formatExpenseRange("2026-12-01", "2026-12-11")).toMatch(/2026/);
    expect(monthStartIso().endsWith("-01")).toBe(true);
    const list: ExpenseList = {
      items: [sample, { ...sample, id: "e2", status: "VOID" }],
      total_cents: 10500,
      recoverable_tax_cents: 500,
      by_category: [],
    };
    expect(liveExpenseCount(list)).toBe(1);
  });
});
