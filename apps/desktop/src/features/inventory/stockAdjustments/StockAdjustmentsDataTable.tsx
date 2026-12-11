import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { MovementRow } from "../api";
import { AdjustmentDirectionBadge } from "./AdjustmentDirectionBadge";
import { AdjustmentStatusBadge } from "./AdjustmentStatusBadge";
import { StockAdjustmentActionsMenu, adjustmentRowActions } from "./StockAdjustmentActionsMenu";
import {
  AdjustmentActorCell,
  AdjustmentQuantityCell,
  AdjustmentReasonCell,
  AdjustmentReferenceCell,
  AdjustmentWhenCell,
  StockAdjustmentRowIdentity,
} from "./StockAdjustmentRow";

export function StockAdjustmentsDataTable({
  rows,
  searchPlaceholder,
  query,
  onQuery,
  filters,
  onView,
  toolbarActions,
}: {
  rows: readonly MovementRow[];
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  onView: (row: MovementRow) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<MovementRow>[] = [
      {
        id: "ref",
        header: "Adj. no.",
        cell: (row) => <AdjustmentReferenceCell row={row} />,
      },
      {
        id: "when",
        header: "Date & time",
        className: "hidden md:table-cell",
        cell: (row) => <AdjustmentWhenCell createdAt={row.created_at} />,
      },
      {
        id: "item",
        header: "Item",
        cell: (row) => <StockAdjustmentRowIdentity row={row} />,
      },
      {
        id: "type",
        header: "Type",
        cell: (row) => <AdjustmentDirectionBadge quantity={row.quantity} />,
      },
      {
        id: "qty",
        header: "Quantity",
        align: "right",
        cell: (row) => <AdjustmentQuantityCell quantity={row.quantity} />,
      },
      {
        id: "reason",
        header: "Reason",
        className: "hidden lg:table-cell",
        cell: (row) => <AdjustmentReasonCell reasonCode={row.reason_code} />,
      },
      {
        id: "by",
        header: "Done by",
        className: "hidden xl:table-cell",
        cell: (row) => <AdjustmentActorCell name={row.user_name} />,
      },
      {
        id: "status",
        header: "Status",
        cell: () => <AdjustmentStatusBadge status="posted" />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (row) => (
          <StockAdjustmentActionsMenu row={row} actions={adjustmentRowActions({ row, onView })} />
        ),
      },
    ];
    return cols;
  }, [onView]);

  return (
    <DataTable
      aria-label="Stock adjustments"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="52rem"
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.id}
      toolbar={{
        search: {
          value: query,
          label: "Search adjustments",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No adjustments match this search." : "No stock adjustments yet",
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
