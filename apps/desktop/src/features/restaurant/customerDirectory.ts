import type { Customer } from "@ai-pos/shared-types";

export interface DirectoryCustomer {
  customer_type: string;
  current_balance_cents: number;
  credit_limit_cents: number;
  overdue_cents: number;
}

export interface DirectoryStats {
  receivable: number;
  overdue: number;
  overdueAccounts: number;
  wholesale: number;
  retail: number;
  utilisation: number;
}

export interface SupplierDirectoryRow {
  id: string;
  name: string;
  code: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
}

export interface SupplierMoneyRow {
  supplier_id: string;
  name: string;
  code: string;
  trn: string | null;
  payment_terms_days: number;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  open_bills: number;
  outstanding_cents: number;
  overdue_cents: number;
  due_7d_cents: number;
  credit_cents: number;
}

export interface ListedSupplier {
  id: string;
  name: string;
  code: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  contact_name: string | null;
  trn: string | null;
  is_active: boolean;
  payment_terms_days: number | null;
  open_bills: number | null;
  outstanding_cents: number | null;
  overdue_cents: number | null;
  due_7d_cents: number | null;
  credit_cents: number | null;
}

/** The three cards on the Business Pro customers page. */
export function customerDirectoryStats(rows: readonly DirectoryCustomer[]): DirectoryStats {
  const wholesale = rows.filter((row) => row.customer_type === "WHOLESALE");
  const receivable = wholesale.reduce((sum, row) => sum + Math.max(0, row.current_balance_cents), 0);
  const limit = wholesale.reduce((sum, row) => sum + row.credit_limit_cents, 0);
  const overdue = rows.reduce((sum, row) => sum + row.overdue_cents, 0);
  return {
    receivable,
    overdue,
    overdueAccounts: rows.filter((row) => row.overdue_cents > 0).length,
    wholesale: wholesale.length,
    retail: rows.length - wholesale.length,
    utilisation: limit > 0 ? Math.round((receivable / limit) * 100) : 0,
  };
}

export function visibleCustomers(
  rows: readonly Customer[],
  query: string,
  type: "all" | "WHOLESALE" | "RETAIL",
  includeInactive: boolean,
): Customer[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (!includeInactive && !row.is_active) return false;
    if (type !== "all" && row.customer_type !== type) return false;
    if (needle === "") return true;
    return [row.company_name, row.name, row.code, row.phone, row.email, row.trn_vat_number]
      .filter((part): part is string => Boolean(part))
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
}

/** Directory rows carry contact details. Balance rows fill terms and money. Either source can arrive alone. */
export function mergeSuppliers(directory: readonly SupplierDirectoryRow[], balances: readonly SupplierMoneyRow[]): ListedSupplier[] {
  const byId = new Map<string, ListedSupplier>();
  for (const row of directory) {
    byId.set(row.id, {
      id: row.id,
      name: row.name,
      code: row.code,
      phone: row.phone,
      email: row.email,
      address: null,
      contact_name: null,
      trn: null,
      is_active: row.is_active,
      payment_terms_days: null,
      open_bills: null,
      outstanding_cents: null,
      overdue_cents: null,
      due_7d_cents: null,
      credit_cents: null,
    });
  }
  for (const row of balances) {
    const existing = byId.get(row.supplier_id);
    byId.set(row.supplier_id, {
      id: row.supplier_id,
      name: existing?.name ?? row.name,
      code: existing?.code ?? row.code,
      phone: existing?.phone ?? row.phone ?? null,
      email: existing?.email ?? row.email ?? null,
      address: existing?.address ?? row.address ?? null,
      contact_name: existing?.contact_name ?? row.contact_name ?? null,
      trn: row.trn,
      is_active: existing?.is_active ?? true,
      payment_terms_days: row.payment_terms_days,
      open_bills: row.open_bills,
      outstanding_cents: row.outstanding_cents,
      overdue_cents: row.overdue_cents,
      due_7d_cents: row.due_7d_cents,
      credit_cents: row.credit_cents,
    });
  }
  return [...byId.values()].sort((left, right) => left.name.localeCompare(right.name));
}

export function visibleSuppliers(rows: readonly ListedSupplier[], query: string): ListedSupplier[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...rows];
  return rows.filter((row) =>
    [row.name, row.code, row.phone, row.email, row.trn]
      .filter((part): part is string => Boolean(part))
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

/** Walks every page. The list endpoint caps each response at 500 rows. */
export async function loadEveryCustomer(
  page: (path: string) => Promise<{ rows: Customer[]; total: number }>,
): Promise<Customer[]> {
  const limit = 500;
  const collected: Customer[] = [];
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;
  while (offset < total && collected.length < 5000) {
    const batch = await page(`/api/v1/customers?include_inactive=true&limit=${limit}&offset=${offset}`);
    collected.push(...batch.rows);
    total = batch.total > 0 ? batch.total : collected.length;
    if (batch.rows.length === 0 || batch.rows.length < limit) break;
    offset += batch.rows.length;
  }
  return collected;
}
