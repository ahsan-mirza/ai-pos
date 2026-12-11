import type { StockTransfer } from "@ai-pos/shared-types";
import { Truck } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import { TransferActionsMenu, transferRowActions } from "./TransferActionsMenu";
import {
  TransferActorCell,
  TransferItemsCell,
  TransferNumberCell,
  TransferQuantityCell,
  TransferRouteCell,
  TransferWhenCell,
} from "./TransferRow";
import { TransferStatusBadge } from "./TransferStatusBadge";

export function TransfersDataTable({
  rows,
  searchPlaceholder,
  query,
  onQuery,
  filters,
  manage,
  online,
  onView,
  onShip,
  onReceive,
  onCancel,
  toolbarActions,
}: {
  rows: readonly StockTransfer[];
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  manage: boolean;
  online: boolean;
  onView: (transfer: StockTransfer) => void;
  onShip: (transfer: StockTransfer) => void;
  onReceive: (transfer: StockTransfer) => void;
  onCancel: (transfer: StockTransfer) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<StockTransfer>[] = [
      {
        id: "number",
        header: "Transfer no.",
        cell: (transfer) => <TransferNumberCell transfer={transfer} />,
      },
      {
        id: "when",
        header: "Date",
        className: "hidden md:table-cell",
        cell: (transfer) => <TransferWhenCell value={transfer.created_at} />,
      },
      {
        id: "route",
        header: "From → To",
        cell: (transfer) => <TransferRouteCell transfer={transfer} />,
      },
      {
        id: "items",
        header: "Items",
        align: "right",
        className: "hidden lg:table-cell",
        cell: (transfer) => <TransferItemsCell transfer={transfer} />,
      },
      {
        id: "qty",
        header: "Quantity",
        align: "right",
        cell: (transfer) => <TransferQuantityCell transfer={transfer} />,
      },
      {
        id: "status",
        header: "Status",
        cell: (transfer) => <TransferStatusBadge status={transfer.status} />,
      },
      {
        id: "by",
        header: "Created by",
        className: "hidden xl:table-cell",
        cell: (transfer) => <TransferActorCell name={transfer.requested_by_name} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (transfer) => (
          <TransferActionsMenu
            transfer={transfer}
            actions={transferRowActions({
              transfer,
              manage,
              online,
              onView,
              onShip,
              onReceive,
              onCancel,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [manage, online, onCancel, onReceive, onShip, onView]);

  return (
    <DataTable
      aria-label="Stock transfers"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="52rem"
      columns={columns}
      data={[...rows]}
      getRowId={(transfer) => transfer.id}
      onRowClick={onView}
      toolbar={{
        search: {
          value: query,
          label: "Search transfers",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Truck,
        title: query.trim() || filters.some((filter) => filter.value !== filter.clearedValue)
          ? "No transfers match"
          : "No transfers yet",
        description: "Request a transfer to move stock between stores. Stock leaves on ship and arrives on receive.",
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
