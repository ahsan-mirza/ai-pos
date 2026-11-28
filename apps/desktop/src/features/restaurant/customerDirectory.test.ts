import { describe, expect, it } from "vitest";
import type { Customer } from "@ai-pos/shared-types";
import { customerDirectoryStats, loadEveryCustomer, mergeSuppliers, visibleCustomers, visibleSuppliers } from "./customerDirectory";

function customer(patch: Partial<Customer> & Pick<Customer, "id" | "name" | "customer_type">): Customer {
  return {
    code: patch.id.toUpperCase(),
    phone: null,
    email: null,
    company_name: null,
    trn_vat_number: null,
    price_tier: "RETAIL",
    credit_limit_cents: 0,
    current_balance_cents: 0,
    available_credit_cents: 0,
    payment_terms: "DUE_ON_RECEIPT",
    address: null,
    is_active: true,
    overdue_cents: 0,
    open_invoice_count: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...patch,
  };
}

describe("customer directory", () => {
  it("counts wholesale credit, overdue debt, and retail profiles", () => {
    const stats = customerDirectoryStats([
      { customer_type: "RETAIL", current_balance_cents: 0, credit_limit_cents: 0, overdue_cents: 0 },
      { customer_type: "WHOLESALE", current_balance_cents: 20000, credit_limit_cents: 40000, overdue_cents: 5000 },
    ]);
    expect(stats.wholesale).toBe(1);
    expect(stats.retail).toBe(1);
    expect(stats.receivable).toBe(20000);
    expect(stats.overdue).toBe(5000);
    expect(stats.overdueAccounts).toBe(1);
    expect(stats.utilisation).toBe(50);
  });

  it("keeps inactive customers available and matches company, code, phone, and TRN", () => {
    const rows = [
      customer({ id: "a", name: "Ahsan", code: "AHSA-0001", phone: "+9715550107433", customer_type: "RETAIL" }),
      customer({
        id: "k",
        name: "Kasool",
        company_name: "Hajj Sahib kerwet",
        code: "KASO-0002",
        trn_vat_number: "100000000000003",
        customer_type: "WHOLESALE",
        is_active: false,
      }),
    ];
    expect(visibleCustomers(rows, "", "all", false).map((row) => row.id)).toEqual(["a"]);
    expect(visibleCustomers(rows, "kerwet", "all", true).map((row) => row.id)).toEqual(["k"]);
    expect(visibleCustomers(rows, "AHSA", "WHOLESALE", true)).toEqual([]);
  });

  it("joins supplier contacts with payable balances and keeps a supplier that only one source returned", () => {
    const rows = mergeSuppliers(
      [{ id: "s1", name: "Mill", code: "MILL", phone: "+971500000001", email: "mill@example.com", is_active: true }],
      [
        {
          supplier_id: "s1",
          name: "Mill",
          code: "MILL",
          trn: "100000000000001",
          payment_terms_days: 30,
          open_bills: 2,
          outstanding_cents: 1500,
          overdue_cents: 0,
          due_7d_cents: 1500,
          credit_cents: 0,
        },
        {
          supplier_id: "s2",
          name: "Farm",
          code: "FARM",
          trn: null,
          payment_terms_days: 0,
          open_bills: 0,
          outstanding_cents: 0,
          overdue_cents: 0,
          due_7d_cents: 0,
          credit_cents: 0,
        },
      ],
    );
    expect(rows.map((row) => row.name)).toEqual(["Farm", "Mill"]);
    expect(rows.find((row) => row.id === "s1")).toMatchObject({ phone: "+971500000001", outstanding_cents: 1500, trn: "100000000000001" });
    expect(visibleSuppliers(rows, "mill")).toHaveLength(1);
  });

  it("follows the total across more than one page", async () => {
    const rows = await loadEveryCustomer(async (path) => {
      const offset = Number(new URLSearchParams(path.split("?")[1]).get("offset"));
      if (offset === 0) {
        return {
          rows: Array.from({ length: 500 }, (_, index) => customer({ id: `c-${index}`, name: `Customer ${index}`, customer_type: "RETAIL" })),
          total: 501,
        };
      }
      return { rows: [customer({ id: "last", name: "Last", customer_type: "RETAIL" })], total: 501 };
    });
    expect(rows).toHaveLength(501);
    expect(rows.at(-1)?.id).toBe("last");
  });
});
