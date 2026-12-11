import { formatMoney } from "@ai-pos/shared-types";
import type { ReactNode } from "react";
import type { DataTableColumn, RowActionItem, TableFilter } from "../../../components/DataTable";
import { DataTable } from "../../../components/DataTable";
import { badgeLabel, methodLabel, type Bill, type BillFilters } from "../billHistory";
import {
  SaleChannelCell,
  SaleCustomerCell,
  SaleInvoiceCell,
  SalePaymentCell,
  SaleStatusCell,
  SaleTotalCell,
  SaleWhenCell,
} from "./SaleHistoryRow";

export function saleHistoryColumns(options: {
  visible: readonly Bill[];
  checked: ReadonlySet<string>;
  showChannel: boolean;
  currency: string;
  onToggle: (id: string) => void;
  onToggleAll: (selectAll: boolean) => void;
}): DataTableColumn<Bill>[] {
  const { visible, checked, showChannel, currency, onToggle, onToggleAll } = options;
  const allChecked = visible.length > 0 && visible.every((bill) => checked.has(bill.id));
  const columns: DataTableColumn<Bill>[] = [
    {
      id: "select",
      header: (
        <input
          type="checkbox"
          aria-label="Select all shown bills"
          checked={allChecked}
          onChange={() => onToggleAll(!allChecked)}
        />
      ),
      width: "2.75rem",
      cell: (bill) => (
        <input type="checkbox" aria-label={`Select ${bill.invoice}`} checked={checked.has(bill.id)} onChange={() => onToggle(bill.id)} />
      ),
    },
    {
      id: "invoice",
      header: "Invoice #",
      sortValue: (bill) => bill.invoice,
      cell: (bill) => <SaleInvoiceCell bill={bill} />,
    },
    {
      id: "when",
      header: "Date & Time",
      sortValue: (bill) => bill.createdAt,
      className: "whitespace-nowrap",
      cell: (bill) => <SaleWhenCell bill={bill} />,
    },
    {
      id: "customer",
      header: "Customer",
      sortValue: (bill) => bill.customer,
      cell: (bill) => <SaleCustomerCell bill={bill} />,
    },
  ];

  if (showChannel) {
    columns.push({
      id: "channel",
      header: "Type",
      sortValue: (bill) => bill.channel,
      cell: (bill) => <SaleChannelCell bill={bill} />,
    });
  }

  columns.push(
    {
      id: "total",
      header: `Total (${currency})`,
      align: "right",
      sortValue: (bill) => bill.totalCents,
      cell: (bill) => <SaleTotalCell bill={bill} />,
    },
    {
      id: "payment",
      header: "Payment",
      sortValue: (bill) => methodLabel(bill.paymentMethod),
      cell: (bill) => <SalePaymentCell bill={bill} />,
    },
    {
      id: "status",
      header: "Status",
      sortValue: (bill) => badgeLabel(bill.badge),
      cell: (bill) => <SaleStatusCell bill={bill} />,
    },
  );

  return columns;
}

export function SaleHistoryDataTable({
  bills,
  columns,
  loading,
  error,
  filters,
  selectedId,
  onSelect,
  onRetry,
  onSearch,
  filtersConfig,
  rowActions,
  emptyState,
  toolbarActions,
}: {
  bills: Bill[];
  columns: DataTableColumn<Bill>[];
  loading: boolean;
  error: string | null;
  filters: BillFilters;
  selectedId: string | null;
  onSelect: (bill: Bill) => void;
  onRetry: () => void;
  onSearch: (query: string) => void;
  filtersConfig: TableFilter[];
  rowActions: (bill: Bill) => RowActionItem[];
  emptyState: { title: string; description: string; action?: ReactNode };
  toolbarActions?: ReactNode;
}) {
  return (
    <DataTable
      aria-label="Completed bills"
      variant="flush"
      density="compact"
      stickyHeader
      className="min-h-0 min-w-0 flex-1"
      minWidth="40rem"
      data={bills}
      getRowId={(bill) => bill.id}
      columns={columns}
      isLoading={loading}
      error={error}
      onRetry={onRetry}
      isRowActive={(bill) => bill.id === selectedId}
      onRowClick={onSelect}
      pagination={{ mode: "client", pageSize: 10, resetKey: filters }}
      emptyState={emptyState}
      rowActionLabel={(bill) => bill.invoice}
      rowActions={rowActions}
      toolbar={{
        search: {
          value: filters.query,
          onChange: onSearch,
          placeholder: "Search by invoice, customer, or item...",
          label: "Search bills",
        },
        filters: filtersConfig,
        actions: toolbarActions,
      }}
    />
  );
}

/** Export helper for CSV — amounts stay as saved on the bill. */
export function saleHistoryCsvRows(bills: readonly Bill[]): string[][] {
  return bills.map((bill) => [
    bill.invoice,
    bill.createdAt,
    bill.customer,
    formatMoney(bill.totalCents, bill.currency),
    methodLabel(bill.paymentMethod),
    badgeLabel(bill.badge),
    formatMoney(bill.dueCents, bill.currency),
  ]);
}
