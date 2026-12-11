import { PAYMENT_TERMS_LABELS, formatMoney, type Customer } from "@ai-pos/shared-types";
import { Users } from "lucide-react";
import type { ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import { customerRowActions } from "./CustomerActionsMenu";
import { CustomerBalanceBadge } from "./CustomerBalanceBadge";
import { CustomerRowIdentity } from "./CustomerRow";
import { CustomerTypeBadge } from "./CustomerTypeBadge";

export function CustomersDataTable({
  rows,
  currency,
  query,
  onQuery,
  filters,
  loading,
  selectedId,
  onStatement,
  onEdit,
  toolbarActions,
}: {
  rows: readonly Customer[];
  currency: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  loading: boolean;
  selectedId?: string | null;
  onStatement: (customer: Customer) => void;
  onEdit: (customer: Customer) => void;
  toolbarActions?: ReactNode;
}) {
  const columns: DataTableColumn<Customer>[] = [
    {
      id: "customer",
      header: "Customer",
      cell: (row) => <CustomerRowIdentity customer={row} />,
    },
    {
      id: "tier",
      header: "Type · tier",
      cell: (row) => <CustomerTypeBadge customer={row} />,
    },
    {
      id: "terms",
      header: "Terms",
      className: "hidden md:table-cell",
      cell: (row) => (row.customer_type === "WHOLESALE" ? PAYMENT_TERMS_LABELS[row.payment_terms] : "—"),
    },
    {
      id: "trn",
      header: "TRN",
      className: "hidden lg:table-cell font-mono text-xs",
      cell: (row) => row.trn_vat_number ?? "—",
    },
    {
      id: "limit",
      header: "Credit limit",
      align: "right",
      className: "hidden xl:table-cell",
      cell: (row) => (row.customer_type === "WHOLESALE" ? formatMoney(row.credit_limit_cents, currency) : "—"),
    },
    {
      id: "balance",
      header: "Balance",
      align: "right",
      className: "font-semibold",
      cell: (row) => formatMoney(row.current_balance_cents, currency),
    },
    {
      id: "available",
      header: "Available",
      align: "right",
      className: "hidden lg:table-cell",
      cell: (row) =>
        row.customer_type === "WHOLESALE" ? (
          <span className={row.available_credit_cents < 0 ? "font-semibold text-accent" : ""}>
            {formatMoney(row.available_credit_cents, currency)}
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "overdue",
      header: "Overdue",
      className: "pl-4",
      cell: (row) => <CustomerBalanceBadge customer={row} currency={currency} />,
    },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" data-customers="table">
      <DataTable
        aria-label="Customers"
        variant="flush"
        minWidth="56rem"
        columns={columns}
        data={[...rows]}
        getRowId={(row) => row.id}
        onRowClick={onStatement}
        isRowActive={selectedId ? (row) => row.id === selectedId : undefined}
        rowActionLabel={(row) => row.company_name ?? row.name}
        rowActions={(row) => customerRowActions({ customer: row, onStatement, onEdit })}
        toolbar={{
          search: {
            value: query,
            onChange: onQuery,
            label: "Search customers",
            placeholder: "Company, contact, code, phone, TRN",
          },
          filters,
          actions: toolbarActions,
        }}
        isLoading={loading}
        rowClassName={(row) => (row.is_active ? "" : "opacity-50")}
        emptyState={
          query.trim().length >= 2
            ? { icon: Users, title: `No customer matches "${query.trim()}"` }
            : { icon: Users, title: "No customers match these filters" }
        }
        pagination={{ mode: "client", resetKey: `${query}|${filters.map((f) => `${f.id}:${f.value}`).join("|")}` }}
      />
    </div>
  );
}
