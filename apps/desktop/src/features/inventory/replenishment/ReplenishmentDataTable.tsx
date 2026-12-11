import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { Package } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import { ReplenishmentActionsMenu, replenishmentRowActions } from "./ReplenishmentActionsMenu";
import { ReplenishmentItemCell } from "./ReplenishmentItemCell";
import { ReplenishmentStatusBadge } from "./ReplenishmentStatusBadge";
import { ReorderLevelCell } from "./ReorderLevelCell";
import { StockQuantityCell } from "./StockQuantityCell";
import { SuggestedQuantityCell } from "./SuggestedQuantityCell";
import { sourceLabel } from "./replenishmentMetrics";

export function ReplenishmentDataTable({
  rows,
  searchPlaceholder,
  query,
  onQuery,
  filters,
  manage,
  online,
  quantities,
  selected,
  onToggle,
  onQuantity,
  onView,
  onAccept,
  onDismiss,
  toolbarActions,
}: {
  rows: readonly ReplenishmentSuggestion[];
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  manage: boolean;
  online: boolean;
  quantities: Record<string, string>;
  selected: ReadonlySet<string>;
  onToggle: (id: string, checked: boolean) => void;
  onQuantity: (id: string, value: string) => void;
  onView: (row: ReplenishmentSuggestion) => void;
  onAccept: (row: ReplenishmentSuggestion) => void;
  onDismiss: (row: ReplenishmentSuggestion) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<ReplenishmentSuggestion>[] = [
      {
        id: "select",
        header: "",
        cell: (row) =>
          row.status === "PENDING" ? (
            <input
              type="checkbox"
              className="h-5 w-5 rounded border-zinc-300 text-primary"
              aria-label={`Include ${row.product_name}`}
              checked={selected.has(row.id)}
              onChange={(event) => onToggle(row.id, event.target.checked)}
              onClick={(event) => event.stopPropagation()}
            />
          ) : null,
      },
      {
        id: "item",
        header: "Product",
        cell: (row) => <ReplenishmentItemCell row={row} />,
      },
      {
        id: "stock",
        header: "Current stock",
        align: "right",
        cell: (row) => <StockQuantityCell row={row} />,
      },
      {
        id: "need",
        header: "Need",
        align: "right",
        className: "hidden md:table-cell",
        cell: (row) => <ReorderLevelCell row={row} />,
      },
      {
        id: "suggested",
        header: "Suggested qty",
        align: "right",
        cell: (row) => (
          <SuggestedQuantityCell
            row={row}
            editableQty={quantities[row.id]}
            onChange={row.status === "PENDING" ? (value) => onQuantity(row.id, value) : undefined}
          />
        ),
      },
      {
        id: "source",
        header: "Source",
        className: "hidden lg:table-cell",
        cell: (row) => <span className="text-sm text-zinc-600 dark:text-zinc-300">{sourceLabel(row)}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => <ReplenishmentStatusBadge row={row} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (row) => (
          <ReplenishmentActionsMenu
            row={row}
            actions={replenishmentRowActions({
              row,
              manage,
              online,
              onView,
              onAccept,
              onDismiss,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [manage, online, onAccept, onDismiss, onQuantity, onToggle, onView, quantities, selected]);

  return (
    <DataTable
      aria-label="Replenishment suggestions"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="56rem"
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.id}
      onRowClick={onView}
      toolbar={{
        search: {
          value: query,
          label: "Search replenishment",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Package,
        title: query.trim() || filters.some((filter) => filter.value !== filter.clearedValue)
          ? "No suggestions match"
          : "Nothing needs reordering yet",
        description: "Create replenishment to calculate suggestions from current stock and sales.",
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
