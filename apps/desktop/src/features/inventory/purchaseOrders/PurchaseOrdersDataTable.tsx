import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { PurchaseOrder } from "../api";
import { PurchaseOrderActionsMenu, purchaseOrderRowActions } from "./PurchaseOrderActionsMenu";
import {
  PurchaseOrderDateCell,
  PurchaseOrderItemCount,
  PurchaseOrderNumberCell,
  PurchaseOrderReceivedCell,
  PurchaseOrderSupplierCell,
  PurchaseOrderTotalCell,
} from "./PurchaseOrderRow";
import { PurchaseOrderStatusBadge } from "./PurchaseOrderStatusBadge";

export function PurchaseOrdersDataTable({
  rows,
  currency,
  searchPlaceholder,
  query,
  onQuery,
  filters,
  canWrite,
  online,
  busy,
  onOpen,
  onPlace,
  onReceive,
  onCancel,
  toolbarActions,
}: {
  rows: readonly PurchaseOrder[];
  currency: string;
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  onOpen: (order: PurchaseOrder) => void;
  onPlace: (order: PurchaseOrder) => void;
  onReceive: (order: PurchaseOrder) => void;
  onCancel: (order: PurchaseOrder) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<PurchaseOrder>[] = [
      {
        id: "number",
        header: "PO number",
        cell: (order) => (
          <button type="button" className="text-start" onClick={() => onOpen(order)}>
            <PurchaseOrderNumberCell number={order.number} />
          </button>
        ),
      },
      {
        id: "supplier",
        header: "Supplier",
        cell: (order) => <PurchaseOrderSupplierCell name={order.supplier_name} />,
      },
      {
        id: "created",
        header: "Order date",
        className: "hidden md:table-cell",
        cell: (order) => <PurchaseOrderDateCell value={order.ordered_at ?? order.created_at} />,
      },
      {
        id: "expected",
        header: "Expected",
        className: "hidden lg:table-cell",
        cell: (order) => <PurchaseOrderDateCell value={order.expected_at} />,
      },
      {
        id: "items",
        header: "Items",
        align: "right",
        cell: (order) => <PurchaseOrderItemCount order={order} />,
      },
      {
        id: "total",
        header: "Total",
        align: "right",
        cell: (order) => <PurchaseOrderTotalCell cents={order.total_cost_cents} currency={currency} />,
      },
      {
        id: "received",
        header: "Received",
        className: "hidden md:table-cell",
        cell: (order) => <PurchaseOrderReceivedCell order={order} />,
      },
      {
        id: "status",
        header: "Status",
        cell: (order) => <PurchaseOrderStatusBadge status={order.status} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (order) => (
          <PurchaseOrderActionsMenu
            order={order}
            actions={purchaseOrderRowActions({
              order,
              busy,
              online,
              canWrite,
              onOpen,
              onPlace,
              onReceive,
              onCancel,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [busy, canWrite, currency, onCancel, onOpen, onPlace, onReceive, online]);

  return (
    <DataTable
      aria-label="Purchase orders"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="56rem"
      columns={columns}
      data={[...rows]}
      getRowId={(order) => order.id}
      toolbar={{
        search: {
          value: query,
          label: "Search purchase orders",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No purchase orders match this search." : "No purchase orders yet",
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
