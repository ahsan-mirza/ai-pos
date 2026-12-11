import { formatMoney } from "@ai-pos/shared-types";
import type { ReactNode } from "react";
import type { DataTableColumn, RowActionItem, TableFilter } from "../../components/DataTable";
import { DataTable } from "../../components/DataTable";
import type { VoidWasteFilters } from "./VoidWasteFilterDrawer";
import type { VoidWasteRecord } from "./voidWasteRecords";
import {
  VoidWasteActorCell,
  VoidWasteQtyCell,
  VoidWasteReasonCell,
  VoidWasteReferenceCell,
  VoidWasteTitleCell,
  VoidWasteTypeCell,
  VoidWasteValueCell,
  VoidWasteWhenCell,
} from "./VoidWasteRecordRow";

export function voidWasteColumns(currency: string): DataTableColumn<VoidWasteRecord>[] {
  return [
    {
      id: "when",
      header: "Date & Time",
      sortValue: (row) => row.at,
      className: "whitespace-nowrap",
      cell: (row) => <VoidWasteWhenCell record={row} />,
    },
    {
      id: "type",
      header: "Type",
      sortValue: (row) => row.kind,
      cell: (row) => <VoidWasteTypeCell record={row} />,
    },
    {
      id: "reference",
      header: "Reference",
      sortValue: (row) => row.reference,
      cell: (row) => <VoidWasteReferenceCell record={row} />,
    },
    {
      id: "title",
      header: "Item / Order",
      sortValue: (row) => row.title,
      cell: (row) => <VoidWasteTitleCell record={row} />,
    },
    {
      id: "reason",
      header: "Reason",
      sortValue: (row) => row.reason,
      cell: (row) => <VoidWasteReasonCell record={row} />,
    },
    {
      id: "qty",
      header: "Qty",
      align: "right",
      sortValue: (row) => row.quantity ?? -1,
      cell: (row) => <VoidWasteQtyCell record={row} />,
    },
    {
      id: "value",
      header: `Value (${currency})`,
      align: "right",
      sortValue: (row) => row.valueCents ?? -1,
      cell: (row) => <VoidWasteValueCell record={row} currency={currency} />,
    },
    {
      id: "actor",
      header: "By",
      sortValue: (row) => row.actor,
      cell: (row) => <VoidWasteActorCell record={row} />,
    },
  ];
}

export function VoidWasteDataTable({
  records,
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
  records: VoidWasteRecord[];
  columns: DataTableColumn<VoidWasteRecord>[];
  loading: boolean;
  error: string | null;
  filters: VoidWasteFilters;
  selectedId: string | null;
  onSelect: (record: VoidWasteRecord) => void;
  onRetry: () => void;
  onSearch: (query: string) => void;
  filtersConfig: TableFilter[];
  rowActions: (record: VoidWasteRecord) => RowActionItem[];
  emptyState: { title: string; description: string; action?: ReactNode };
  toolbarActions?: ReactNode;
}) {
  return (
    <DataTable
      aria-label="Void and waste records"
      variant="flush"
      density="compact"
      stickyHeader
      className="min-h-0 min-w-0 flex-1"
      minWidth="48rem"
      data={records}
      getRowId={(row) => row.id}
      columns={columns}
      isLoading={loading}
      error={error}
      onRetry={onRetry}
      isRowActive={(row) => row.id === selectedId}
      onRowClick={onSelect}
      pagination={{ mode: "client", pageSize: 10, resetKey: filters }}
      emptyState={emptyState}
      rowActionLabel={(row) => row.reference}
      rowActions={rowActions}
      toolbar={{
        search: {
          value: filters.query,
          onChange: onSearch,
          placeholder: "Search by order, item, reason or user...",
          label: "Search void and waste records",
        },
        filters: filtersConfig,
        actions: toolbarActions,
      }}
    />
  );
}

export function voidWasteCsvRows(records: readonly VoidWasteRecord[], currency: string): string[][] {
  return records.map((row) => [
    row.at,
    row.kind,
    row.reference,
    row.title,
    row.reason,
    row.quantity == null ? "" : String(row.quantity),
    row.valueCents == null ? "" : formatMoney(row.valueCents, currency),
    row.actor,
  ]);
}
