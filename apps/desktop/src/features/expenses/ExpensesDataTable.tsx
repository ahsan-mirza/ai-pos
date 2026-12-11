import type { Expense } from "@ai-pos/shared-types";
import { FileText, Plus } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../components/DataTable";
import { PrimaryButton } from "../inventory/ui";
import { expenseRowActions } from "./ExpenseActionsMenu";
import {
  ExpenseIdentity,
  ExpensePaidFromCell,
  ExpenseSupplierCell,
  ExpenseTotalCell,
  ExpenseVatCell,
  ExpenseWhenCell,
} from "./ExpenseRow";

export function ExpensesDataTable({
  rows,
  currency,
  query,
  onQuery,
  filters,
  toolbarActions,
  onView,
  onVoid,
  onRecord,
  canRecord,
}: {
  rows: readonly Expense[];
  currency: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  toolbarActions?: ReactNode;
  onView: (row: Expense) => void;
  onVoid: (row: Expense) => void;
  onRecord: () => void;
  canRecord: boolean;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<Expense>[] = [
      {
        id: "when",
        header: "Date & Time",
        sortValue: (row) => row.spent_on,
        cell: (row) => <ExpenseWhenCell spentOn={row.spent_on} />,
      },
      {
        id: "expense",
        header: "Expense",
        sortValue: (row) => row.description,
        cell: (row) => <ExpenseIdentity expense={row} onOpen={() => onView(row)} />,
      },
      {
        id: "supplier",
        header: "Supplier",
        className: "hidden md:table-cell",
        cell: (row) => <ExpenseSupplierCell expense={row} />,
      },
      {
        id: "paid",
        header: "Paid From",
        className: "hidden sm:table-cell",
        cell: (row) => <ExpensePaidFromCell expense={row} />,
      },
      {
        id: "vat",
        header: `VAT (${currency})`,
        align: "right",
        className: "hidden lg:table-cell",
        sortValue: (row) => row.tax_cents,
        cell: (row) => <ExpenseVatCell expense={row} currency={currency} />,
      },
      {
        id: "total",
        header: `Total (${currency})`,
        align: "right",
        sortValue: (row) => row.total_cents,
        cell: (row) => <ExpenseTotalCell expense={row} currency={currency} />,
      },
    ];
    return cols;
  }, [currency, onView]);

  return (
    <DataTable
      aria-label="Expense records"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.id}
      rowClassName={(row) => (row.status === "VOID" ? "opacity-50" : "")}
      toolbar={{
        search: {
          value: query,
          label: "Search expenses",
          placeholder: "Search expense, supplier or note...",
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      rowActions={(row) => expenseRowActions(row, { onView, onVoid })}
      rowActionLabel={(row) => `Actions for ${row.number}`}
      emptyState={{
        icon: FileText,
        title: "No expenses in this period",
        description: "Record an expense to start tracking your business spending and VAT.",
        action: canRecord ? (
          <PrimaryButton onClick={onRecord}>
            <span className="inline-flex items-center gap-2">
              <Plus size={16} aria-hidden="true" />
              Record Expense
            </span>
          </PrimaryButton>
        ) : undefined,
      }}
      pagination={{
        mode: "client",
        currentPage: page,
        pageSize,
        onPageChange: setPage,
        onPageSizeChange: (size) => {
          setPageSize(size);
          setPage(1);
        },
        resetKey: [query, filters.map((filter) => `${filter.id}:${filter.value}`).join("|")],
      }}
    />
  );
}
